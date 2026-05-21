"""Full backend test for Czech multiplayer quiz app."""
import os
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://godot-quiz-network.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"


def _sample_quiz():
    rounds = []
    for ri in range(5):
        qs = []
        for qi in range(10):
            mod = qi % 3
            if mod == 0:
                qs.append({"type": "mc", "text": f"K{ri+1} Q{qi+1}",
                           "options": ["A1", "B1", "C1", "D1", "E1"], "correct": "A"})
            elif mod == 1:
                qs.append({"type": "open", "text": f"K{ri+1} Q{qi+1}", "note": "n/a"})
            else:
                qs.append({"type": "multi", "text": f"K{ri+1} Q{qi+1}", "note": "n/a"})
        rounds.append({"title": f"Kolo {ri+1}", "questions": qs})
    return {"title": "Test kvíz", "rounds": rounds}


@pytest.fixture(scope="module")
def game_ctx():
    r = requests.post(f"{API}/games", json=_sample_quiz())
    assert r.status_code == 200, r.text
    data = r.json()
    assert "code" in data and "host_token" in data and "id" in data
    code = data["code"]
    host_token = data["host_token"]
    # Join two players
    p1 = requests.post(f"{API}/games/{code}/join", json={"nickname": "Alice"}).json()
    p2 = requests.post(f"{API}/games/{code}/join", json={"nickname": "Bob"}).json()
    ctx = {"code": code, "host_token": host_token, "p1": p1, "p2": p2}
    yield ctx
    # cleanup
    requests.delete(f"{API}/games/{code}", params={"host_token": host_token})


# ----- Create / Join -----
def test_create_validates_rounds():
    r = requests.post(f"{API}/games", json={"rounds": []})
    assert r.status_code == 400


def test_join_duplicate(game_ctx):
    r = requests.post(f"{API}/games/{game_ctx['code']}/join", json={"nickname": "Alice"})
    assert r.status_code == 400


def test_join_empty_nickname(game_ctx):
    r = requests.post(f"{API}/games/{game_ctx['code']}/join", json={"nickname": "  "})
    assert r.status_code == 400


# ----- State visibility -----
def test_state_hides_correct_from_player(game_ctx):
    code = game_ctx["code"]
    r = requests.get(f"{API}/games/{code}/state", params={"token": game_ctx["p1"]["token"]})
    assert r.status_code == 200
    st = r.json()
    q0 = st["rounds"][0]["questions"][0]
    assert "correct" not in q0
    assert "note" not in q0


def test_state_shows_correct_to_host(game_ctx):
    code = game_ctx["code"]
    r = requests.get(f"{API}/games/{code}/state", params={"token": game_ctx["host_token"]})
    st = r.json()
    assert st["rounds"][0]["questions"][0].get("correct") == "A"


def test_state_other_player_answers_hidden(game_ctx):
    code = game_ctx["code"]
    r = requests.get(f"{API}/games/{code}/state", params={"token": game_ctx["p1"]["token"]})
    st = r.json()
    for p in st["players"]:
        if p["id"] == game_ctx["p1"]["player_id"]:
            assert "answers" in p
        else:
            assert "answers" not in p
            assert "answered_count" in p


# ----- Host start -----
def test_answer_before_start_rejected(game_ctx):
    code = game_ctx["code"]
    r = requests.post(f"{API}/games/{code}/answer", json={
        "token": game_ctx["p1"]["token"], "round_index": 0, "question_index": 0, "answer": "A"})
    assert r.status_code == 400


def test_host_start_bad_token(game_ctx):
    r = requests.post(f"{API}/games/{game_ctx['code']}/host/start", json={"host_token": "wrong"})
    assert r.status_code == 401


def test_host_start_ok(game_ctx):
    r = requests.post(f"{API}/games/{game_ctx['code']}/host/start",
                      json={"host_token": game_ctx["host_token"]})
    assert r.status_code == 200
    st = requests.get(f"{API}/games/{game_ctx['code']}/state").json()
    assert st["phase"] == "playing"


def test_join_after_start_rejected(game_ctx):
    r = requests.post(f"{API}/games/{game_ctx['code']}/join", json={"nickname": "Late"})
    assert r.status_code == 400


# ----- Answering -----
def test_submit_mc_answer(game_ctx):
    code = game_ctx["code"]
    r = requests.post(f"{API}/games/{code}/answer", json={
        "token": game_ctx["p1"]["token"], "round_index": 0, "question_index": 0, "answer": "A"})
    assert r.status_code == 200
    # P2 wrong answer
    r2 = requests.post(f"{API}/games/{code}/answer", json={
        "token": game_ctx["p2"]["token"], "round_index": 0, "question_index": 0, "answer": "B"})
    assert r2.status_code == 200


def test_submit_open_and_multi(game_ctx):
    code = game_ctx["code"]
    r = requests.post(f"{API}/games/{code}/answer", json={
        "token": game_ctx["p1"]["token"], "round_index": 0, "question_index": 1, "answer": "Moje odpověď"})
    assert r.status_code == 200
    r = requests.post(f"{API}/games/{code}/answer", json={
        "token": game_ctx["p1"]["token"], "round_index": 0, "question_index": 2,
        "answer": ["a", "b", "c"]})
    assert r.status_code == 200


def test_edit_answer(game_ctx):
    code = game_ctx["code"]
    # P1 changes MC from A to C
    r = requests.post(f"{API}/games/{code}/answer", json={
        "token": game_ctx["p1"]["token"], "round_index": 0, "question_index": 0, "answer": "C"})
    assert r.status_code == 200
    st = requests.get(f"{API}/games/{code}/state",
                      params={"token": game_ctx["p1"]["token"]}).json()
    me = next(p for p in st["players"] if p["id"] == game_ctx["p1"]["player_id"])
    a0 = next(a for a in me["answers"] if a["question_index"] == 0)
    assert a0["answer"] == "C"
    # Revert to A for grading test
    requests.post(f"{API}/games/{code}/answer", json={
        "token": game_ctx["p1"]["token"], "round_index": 0, "question_index": 0, "answer": "A"})


# ----- Navigate -----
def test_host_navigate(game_ctx):
    code = game_ctx["code"]
    r = requests.post(f"{API}/games/{code}/host/navigate", json={
        "host_token": game_ctx["host_token"], "question_index": 3})
    assert r.status_code == 200
    st = requests.get(f"{API}/games/{code}/state").json()
    assert st["current_question"] == 3


def test_host_navigate_out_of_range(game_ctx):
    r = requests.post(f"{API}/games/{game_ctx['code']}/host/navigate", json={
        "host_token": game_ctx["host_token"], "question_index": 99})
    assert r.status_code == 400


# ----- Lock / Grade / Show results / Next round -----
def test_lock_round_auto_grades_mc(game_ctx):
    code = game_ctx["code"]
    r = requests.post(f"{API}/games/{code}/host/lock-round",
                      json={"host_token": game_ctx["host_token"]})
    assert r.status_code == 200
    st = requests.get(f"{API}/games/{code}/state",
                      params={"token": game_ctx["host_token"]}).json()
    assert st["phase"] == "grading"
    assert st["round_locked"] is True
    p1 = next(p for p in st["players"] if p["id"] == game_ctx["p1"]["player_id"])
    a0 = next(a for a in p1["answers"] if a["question_index"] == 0)
    assert a0["graded_correct"] is True  # A is correct
    p2 = next(p for p in st["players"] if p["id"] == game_ctx["p2"]["player_id"])
    a0_p2 = next(a for a in p2["answers"] if a["question_index"] == 0)
    assert a0_p2["graded_correct"] is False


def test_answer_blocked_when_locked(game_ctx):
    r = requests.post(f"{API}/games/{game_ctx['code']}/answer", json={
        "token": game_ctx["p1"]["token"], "round_index": 0, "question_index": 0, "answer": "A"})
    assert r.status_code == 400


def test_host_grade_open(game_ctx):
    code = game_ctx["code"]
    r = requests.post(f"{API}/games/{code}/host/grade", json={
        "host_token": game_ctx["host_token"],
        "player_id": game_ctx["p1"]["player_id"],
        "round_index": 0, "question_index": 1, "correct": True})
    assert r.status_code == 200


def test_show_results_computes_scores(game_ctx):
    code = game_ctx["code"]
    r = requests.post(f"{API}/games/{code}/host/show-results",
                      json={"host_token": game_ctx["host_token"]})
    assert r.status_code == 200
    st = requests.get(f"{API}/games/{code}/state").json()
    assert st["phase"] == "round_results"
    p1 = next(p for p in st["players"] if p["id"] == game_ctx["p1"]["player_id"])
    # P1: MC q0 correct (A) + open q1 graded true = 2
    assert p1["total_score"] == 2
    assert p1["round_scores"].get("0") == 2
    p2 = next(p for p in st["players"] if p["id"] == game_ctx["p2"]["player_id"])
    assert p2["total_score"] == 0


def test_next_round(game_ctx):
    code = game_ctx["code"]
    r = requests.post(f"{API}/games/{code}/host/next-round",
                      json={"host_token": game_ctx["host_token"]})
    assert r.status_code == 200
    st = requests.get(f"{API}/games/{code}/state").json()
    assert st["phase"] == "playing"
    assert st["current_round"] == 1
    assert st["current_question"] == 0
    assert st["round_locked"] is False


def test_final_phase_after_last_round():
    # Build a 1-round game to quickly test final
    quiz = {"title": "tiny", "rounds": [{"title": "K", "questions": [
        {"type": "mc", "text": "q", "options": ["A", "B"], "correct": "A"}]}]}
    r = requests.post(f"{API}/games", json=quiz).json()
    code, ht = r["code"], r["host_token"]
    pj = requests.post(f"{API}/games/{code}/join", json={"nickname": "Solo"}).json()
    requests.post(f"{API}/games/{code}/host/start", json={"host_token": ht})
    requests.post(f"{API}/games/{code}/answer", json={
        "token": pj["token"], "round_index": 0, "question_index": 0, "answer": "A"})
    requests.post(f"{API}/games/{code}/host/lock-round", json={"host_token": ht})
    requests.post(f"{API}/games/{code}/host/show-results", json={"host_token": ht})
    r2 = requests.post(f"{API}/games/{code}/host/next-round", json={"host_token": ht})
    assert r2.status_code == 200
    st = requests.get(f"{API}/games/{code}/state").json()
    assert st["phase"] == "final"
    requests.delete(f"{API}/games/{code}", params={"host_token": ht})


def test_host_endpoints_reject_bad_token(game_ctx):
    code = game_ctx["code"]
    bad = {"host_token": "nope"}
    for ep in ["lock-round", "show-results", "next-round"]:
        r = requests.post(f"{API}/games/{code}/host/{ep}", json=bad)
        assert r.status_code == 401
