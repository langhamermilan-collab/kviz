from fastapi import FastAPI, APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import secrets
import string
import uuid
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal, Dict, Any
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

# ---------- Models ----------

class QuestionIn(BaseModel):
    type: Literal['mc', 'open', 'multi', 'guess']
    text: str
    options: Optional[List[str]] = None  # for mc
    correct: Optional[str] = None  # for mc: 'A' | 'B' ...
    note: Optional[str] = None  # helper hint for host while grading (e.g. correct answer)
    image: Optional[str] = None  # optional URL to image displayed with question

class RoundIn(BaseModel):
    title: Optional[str] = None
    questions: List[QuestionIn]

class CreateGameIn(BaseModel):
    rounds: List[RoundIn]
    title: Optional[str] = "Kvíz"

class JoinIn(BaseModel):
    nickname: str

class AnswerIn(BaseModel):
    token: str
    round_index: int
    question_index: int
    answer: Any  # str for mc/open, list[str] for multi

class HostActionIn(BaseModel):
    host_token: str

class HostNavigateIn(BaseModel):
    host_token: str
    question_index: int

class GradeIn(BaseModel):
    host_token: str
    player_id: str
    round_index: int
    question_index: int
    points: float  # 0, 0.5, 1 for open/multi; 0, 1, 2 for guess

# ---------- Helpers ----------

def gen_code(length: int = 5) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return ''.join(secrets.choice(alphabet) for _ in range(length))

def gen_token() -> str:
    return secrets.token_urlsafe(16)

async def get_game(code: str) -> Dict[str, Any]:
    g = await db.games.find_one({"code": code.upper()}, {"_id": 0})
    if not g:
        raise HTTPException(404, "Game not found")
    return g

def find_player(g: Dict[str, Any], token: str) -> Optional[Dict[str, Any]]:
    for p in g.get("players", []):
        if p.get("token") == token:
            return p
    return None

def score_round(round_data, answers) -> float:
    """Sum points across all answered questions in a round."""
    score = 0.0
    for _qi, _q in enumerate(round_data["questions"]):
        a = next((a for a in answers if a["question_index"] == _qi), None)
        if not a:
            continue
        pts = a.get("points")
        if isinstance(pts, (int, float)):
            score += float(pts)
    return score

def public_state(g: Dict[str, Any], for_host: bool, requester_player_id: Optional[str] = None) -> Dict[str, Any]:
    """Build a state response. Hide other players' answers from non-host until phase changes."""
    out = {
        "id": g["id"],
        "code": g["code"],
        "title": g.get("title"),
        "phase": g["phase"],
        "current_round": g["current_round"],
        "current_question": g["current_question"],
        "rounds_count": len(g["rounds"]),
        "round_locked": g.get("round_locked", False),
        "rounds": [
            {
                "title": r.get("title") or f"Kolo {i+1}",
                "questions": [
                    {
                        "type": q["type"],
                        "text": q["text"],
                        "options": q.get("options"),
                        "image": q.get("image"),
                        # never expose 'correct' or 'note' to players. host gets full data.
                        **({"correct": q.get("correct"), "note": q.get("note")} if for_host else {}),
                    }
                    for q in r["questions"]
                ],
            }
            for i, r in enumerate(g["rounds"])
        ],
        "players": [
            {
                "id": p["id"],
                "nickname": p["nickname"],
                "total_score": p.get("total_score", 0),
                "round_scores": p.get("round_scores", {}),
                # Detailed answers visible to host always, and to player only for their own
                **(
                    {"answers": p.get("answers", [])}
                    if for_host or p["id"] == requester_player_id
                    else {"answered_count": sum(1 for a in p.get("answers", []) if a.get("round_index") == g["current_round"] and a.get("answer") not in [None, "", []])}
                ),
            }
            for p in g.get("players", [])
        ],
    }
    return out

# ---------- Endpoints ----------

@api_router.get("/")
async def root():
    return {"message": "Quiz API ready"}

# Static template files for download
TEMPLATES_DIR = Path("/app/templates")
ALLOWED_TEMPLATES = {
    "sablona-prazdna.json": "application/json",
    "sablona-prazdna.csv": "text/csv",
    "priklad-vyplneny.json": "application/json",
    "NAVOD.md": "text/markdown",
}

@api_router.get("/templates/{filename}")
async def download_template(filename: str):
    if filename not in ALLOWED_TEMPLATES:
        raise HTTPException(404, "Template not found")
    path = TEMPLATES_DIR / filename
    if not path.exists():
        raise HTTPException(404, "Template file missing")
    return FileResponse(
        path,
        media_type=ALLOWED_TEMPLATES[filename],
        filename=filename,
    )

@api_router.post("/games")
async def create_game(payload: CreateGameIn):
    if not payload.rounds:
        raise HTTPException(400, "At least one round required")
    # Generate unique code
    code = gen_code()
    while await db.games.find_one({"code": code}):
        code = gen_code()
    host_token = gen_token()
    game = {
        "id": str(uuid.uuid4()),
        "code": code,
        "host_token": host_token,
        "title": payload.title or "Kvíz",
        "rounds": [r.model_dump() for r in payload.rounds],
        "current_round": 0,
        "current_question": 0,
        "phase": "lobby",
        "round_locked": False,
        "players": [],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.games.insert_one(game)
    return {"id": game["id"], "code": code, "host_token": host_token}

@api_router.post("/games/{code}/join")
async def join_game(code: str, payload: JoinIn):
    code = code.upper()
    g = await get_game(code)
    nickname = payload.nickname.strip()
    if not nickname:
        raise HTTPException(400, "Nickname required")
    if any(p["nickname"].lower() == nickname.lower() for p in g.get("players", [])):
        raise HTTPException(400, "Tato přezdívka už je obsazená")
    if g["phase"] != "lobby":
        raise HTTPException(400, "Hra už začala")
    player = {
        "id": str(uuid.uuid4()),
        "token": gen_token(),
        "nickname": nickname,
        "answers": [],  # list of {round_index, question_index, answer, graded_correct: bool|None}
        "round_scores": {},  # {round_index_str: score}
        "total_score": 0,
    }
    await db.games.update_one({"code": code}, {"$push": {"players": player}})
    return {"player_id": player["id"], "token": player["token"], "nickname": nickname}

@api_router.get("/games/{code}/state")
async def get_state(code: str, token: Optional[str] = Query(None)):
    code = code.upper()
    g = await get_game(code)
    if token and token == g["host_token"]:
        return public_state(g, for_host=True)
    if token:
        p = find_player(g, token)
        if not p:
            raise HTTPException(401, "Invalid token")
        return public_state(g, for_host=False, requester_player_id=p["id"])
    return public_state(g, for_host=False)

@api_router.post("/games/{code}/answer")
async def submit_answer(code: str, payload: AnswerIn):
    code = code.upper()
    g = await get_game(code)
    p = find_player(g, payload.token)
    if not p:
        raise HTTPException(401, "Invalid token")
    if g["phase"] != "playing":
        raise HTTPException(400, "Nelze odpovídat v této fázi")
    if payload.round_index != g["current_round"]:
        raise HTTPException(400, "Špatné kolo")
    if g.get("round_locked"):
        raise HTTPException(400, "Kolo je uzamčeno")
    # Validate question
    try:
        q = g["rounds"][payload.round_index]["questions"][payload.question_index]
    except (IndexError, KeyError):
        raise HTTPException(400, "Neplatná otázka")
    # Update or insert answer
    answers = p.get("answers", [])
    found = False
    for a in answers:
        if a["round_index"] == payload.round_index and a["question_index"] == payload.question_index:
            a["answer"] = payload.answer
            # reset grading if was graded (since they edited)
            if q["type"] != "mc":
                a["points"] = None
            found = True
            break
    if not found:
        answers.append({
            "round_index": payload.round_index,
            "question_index": payload.question_index,
            "answer": payload.answer,
            "points": None,
        })
    await db.games.update_one(
        {"code": code, "players.id": p["id"]},
        {"$set": {"players.$.answers": answers}}
    )
    return {"ok": True}

@api_router.post("/games/{code}/host/start")
async def host_start(code: str, payload: HostActionIn):
    code = code.upper()
    g = await get_game(code)
    if payload.host_token != g["host_token"]:
        raise HTTPException(401, "Not host")
    if g["phase"] != "lobby":
        raise HTTPException(400, "Hra už začala")
    if not g.get("players"):
        raise HTTPException(400, "Žádní hráči se nepřipojili")
    await db.games.update_one({"code": code}, {"$set": {"phase": "playing", "current_round": 0, "current_question": 0, "round_locked": False}})
    return {"ok": True}

@api_router.post("/games/{code}/host/navigate")
async def host_navigate(code: str, payload: HostNavigateIn):
    code = code.upper()
    g = await get_game(code)
    if payload.host_token != g["host_token"]:
        raise HTTPException(401, "Not host")
    round_data = g["rounds"][g["current_round"]]
    if payload.question_index < 0 or payload.question_index >= len(round_data["questions"]):
        raise HTTPException(400, "Out of range")
    await db.games.update_one({"code": code}, {"$set": {"current_question": payload.question_index}})
    return {"ok": True}

@api_router.post("/games/{code}/host/lock-round")
async def host_lock_round(code: str, payload: HostActionIn):
    code = code.upper()
    g = await get_game(code)
    if payload.host_token != g["host_token"]:
        raise HTTPException(401, "Not host")
    # Auto-grade MC. For non-mc answers, leave graded_correct as None for host to fill in.
    round_idx = g["current_round"]
    round_data = g["rounds"][round_idx]
    for p in g["players"]:
        for a in p.get("answers", []):
            if a["round_index"] != round_idx:
                continue
            q = round_data["questions"][a["question_index"]]
            if q["type"] == "mc":
                is_correct = (
                    a.get("answer") is not None
                    and q.get("correct") is not None
                    and str(a["answer"]).strip().upper() == str(q["correct"]).strip().upper()
                )
                a["points"] = 1.0 if is_correct else 0.0
    await db.games.update_one(
        {"code": code},
        {"$set": {"round_locked": True, "phase": "grading", "players": g["players"]}}
    )
    return {"ok": True}

@api_router.post("/games/{code}/host/grade")
async def host_grade(code: str, payload: GradeIn):
    code = code.upper()
    g = await get_game(code)
    if payload.host_token != g["host_token"]:
        raise HTTPException(401, "Not host")
    p = next((p for p in g["players"] if p["id"] == payload.player_id), None)
    if not p:
        raise HTTPException(404, "Player not found")
    # Find / create answer record (player may have left it blank)
    a = next((a for a in p.get("answers", []) if a["round_index"] == payload.round_index and a["question_index"] == payload.question_index), None)
    if not a:
        a = {"round_index": payload.round_index, "question_index": payload.question_index, "answer": None, "points": payload.points}
        p.setdefault("answers", []).append(a)
    else:
        a["points"] = payload.points
    await db.games.update_one(
        {"code": code, "players.id": p["id"]},
        {"$set": {"players.$.answers": p["answers"]}}
    )
    return {"ok": True}

@api_router.post("/games/{code}/host/show-results")
async def host_show_results(code: str, payload: HostActionIn):
    code = code.upper()
    g = await get_game(code)
    if payload.host_token != g["host_token"]:
        raise HTTPException(401, "Not host")
    round_idx = g["current_round"]
    round_data = g["rounds"][round_idx]
    # Compute round scores per player & accumulate total
    for p in g["players"]:
        ans_this_round = [a for a in p.get("answers", []) if a["round_index"] == round_idx]
        score = score_round(round_data, ans_this_round)
        p.setdefault("round_scores", {})[str(round_idx)] = score
        p["total_score"] = sum(p["round_scores"].values())
    await db.games.update_one({"code": code}, {"$set": {"phase": "round_results", "players": g["players"]}})
    return {"ok": True}

@api_router.post("/games/{code}/host/next-round")
async def host_next_round(code: str, payload: HostActionIn):
    code = code.upper()
    g = await get_game(code)
    if payload.host_token != g["host_token"]:
        raise HTTPException(401, "Not host")
    if g["current_round"] + 1 >= len(g["rounds"]):
        await db.games.update_one({"code": code}, {"$set": {"phase": "final"}})
    else:
        await db.games.update_one({"code": code}, {"$set": {
            "phase": "playing",
            "current_round": g["current_round"] + 1,
            "current_question": 0,
            "round_locked": False,
        }})
    return {"ok": True}

@api_router.delete("/games/{code}")
async def delete_game(code: str, host_token: str = Query(...)):
    code = code.upper()
    g = await get_game(code)
    if host_token != g["host_token"]:
        raise HTTPException(401, "Not host")
    await db.games.delete_one({"code": code})
    return {"ok": True}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
