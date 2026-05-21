import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getState, submitAnswer } from "@/lib/api";
import { fmtPts } from "@/lib/format";
import {
  ChevronLeft, ChevronRight, Loader2, Trophy, Home, Hourglass, Lock, Sparkles
} from "lucide-react";

const POLL_MS = 1500;

const findAnswer = (player, ri, qi) =>
  (player.answers || []).find((a) => a.round_index === ri && a.question_index === qi);

export default function PlayPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [token] = useState(() => localStorage.getItem(`player_token_${code}`));
  const [playerId] = useState(() => localStorage.getItem(`player_id_${code}`));
  const [nickname] = useState(() => localStorage.getItem(`player_nickname_${code}`));
  const [state, setState] = useState(null);
  const [err, setErr] = useState(null);
  // Local question index = the question the player is currently looking at within the round.
  const [localQi, setLocalQi] = useState(0);
  const lastRoundRef = useRef(0);

  useEffect(() => {
    if (!token) {
      toast.error("Nejprve se připoj");
      navigate("/");
      return;
    }
    let active = true;
    const tick = async () => {
      try {
        const s = await getState(code, token);
        if (active) {
          setState(s);
          if (s.current_round !== lastRoundRef.current) {
            lastRoundRef.current = s.current_round;
            setLocalQi(0); // reset to question 1 when new round starts
          }
        }
      } catch (e) {
        if (active) setErr(e.response?.data?.detail || e.message);
      }
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => { active = false; clearInterval(id); };
  }, [code, token, navigate]);

  if (err) return <ErrorView msg={err} />;
  if (!state) return <Loading />;

  const me = state.players.find((p) => p.id === playerId);

  return (
    <div className="min-h-screen pb-16">
      <header className="border-b-2 border-[#1A1A1A] bg-white sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button className="brutal-btn bg-white px-3 py-2" onClick={() => navigate("/")} data-testid="player-home">
              <Home className="w-4 h-4" />
            </button>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">{state.title}</div>
              <div className="heading text-xl">{nickname}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">Skóre</div>
            <div className="mono font-bold text-2xl" data-testid="player-score">{fmtPts(me?.total_score ?? 0)}</div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {state.phase === "lobby" && <PlayerLobby state={state} />}
        {state.phase === "playing" && (
          <PlayerQuestion
            state={state}
            me={me}
            code={code}
            token={token}
            localQi={localQi}
            setLocalQi={setLocalQi}
          />
        )}
        {state.phase === "grading" && <WaitingScreen icon={<Lock className="w-12 h-12" />} title="Kolo uzamčeno" subtitle="Moderátor opravuje odpovědi…" />}
        {state.phase === "round_results" && <RoundResultsPlayer state={state} me={me} />}
        {state.phase === "final" && <FinalScreen state={state} me={me} />}
      </main>
    </div>
  );
}

const Loading = () => (
  <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin" /></div>
);

const ErrorView = ({ msg }) => (
  <div className="min-h-screen flex items-center justify-center p-6">
    <div className="brutal-card max-w-md">
      <h2 className="heading text-3xl mb-2">Chyba</h2>
      <p className="text-sm text-[#4D4D4D]">{msg}</p>
      <a href="/" className="brutal-btn bg-[#FF5C5C] mt-4 inline-flex">Zpět</a>
    </div>
  </div>
);

const PlayerLobby = ({ state }) => (
  <div className="space-y-6">
    <div className="brutal-card bg-[#A6FFD3] text-center" data-testid="player-lobby">
      <Hourglass className="w-16 h-16 mx-auto mb-3" />
      <h2 className="heading text-4xl">Čekáme na start…</h2>
      <p className="mt-2 font-medium">Připojeno {state.players.length} hráčů</p>
    </div>
    <div className="brutal-card">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {state.players.map((p) => (
          <div key={p.id} className="border-2 border-[#1A1A1A] rounded-lg bg-[#FFF9A6] shadow-[3px_3px_0px_#1A1A1A] p-3 text-center font-bold">
            {p.nickname}
          </div>
        ))}
      </div>
    </div>
  </div>
);

const WaitingScreen = ({ icon, title, subtitle }) => (
  <div className="brutal-card text-center" data-testid="waiting-screen">
    <div className="mx-auto mb-3">{icon}</div>
    <h2 className="heading text-3xl md:text-4xl">{title}</h2>
    <p className="mt-2 text-[#4D4D4D] font-medium">{subtitle}</p>
  </div>
);

const PlayerQuestion = ({ state, me, code, token, localQi, setLocalQi }) => {
  const ri = state.current_round;
  const round = state.rounds[ri];
  const qi = localQi;
  const question = round.questions[qi];
  const myAnswer = me ? findAnswer(me, ri, qi)?.answer : null;
  const locked = state.round_locked;
  const [draft, setDraft] = useState(""); // for open
  const [draftMulti, setDraftMulti] = useState(""); // for multi (comma separated)
  const [draftGuess, setDraftGuess] = useState(""); // for guess
  const [saving, setSaving] = useState(false);

  // Sync drafts when question changes
  useEffect(() => {
    if (question.type === "open") setDraft(typeof myAnswer === "string" ? myAnswer : "");
    if (question.type === "multi") {
      setDraftMulti(Array.isArray(myAnswer) ? myAnswer.join(", ") : (typeof myAnswer === "string" ? myAnswer : ""));
    }
    if (question.type === "guess") setDraftGuess(typeof myAnswer === "string" ? myAnswer : (myAnswer != null ? String(myAnswer) : ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qi, ri]);

  const save = async (answer) => {
    setSaving(true);
    try {
      await submitAnswer(code, { token, round_index: ri, question_index: qi, answer });
    } catch (e) {
      toast.error(e.response?.data?.detail || "Chyba ukládání");
    } finally { setSaving(false); }
  };

  const answeredFlags = round.questions.map((_, i) => {
    const a = me ? findAnswer(me, ri, i) : null;
    return a && a.answer != null && a.answer !== "" && (!Array.isArray(a.answer) || a.answer.length > 0);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">
            Kolo {ri + 1} z {state.rounds_count}
          </div>
          <h2 className="heading text-2xl md:text-3xl">{round.title}</h2>
        </div>
        <div className="text-sm font-bold uppercase tracking-wider">
          Otázka {qi + 1} / {round.questions.length}
        </div>
      </div>

      {/* Question dot navigation */}
      <div className="flex flex-wrap gap-2" data-testid="player-question-nav">
        {round.questions.map((_, i) => (
          <button
            key={i}
            onClick={() => setLocalQi(i)}
            className={`w-10 h-10 border-2 border-[#1A1A1A] rounded-md font-bold text-sm transition-all ${
              i === qi
                ? "bg-[#FF5C5C] shadow-[3px_3px_0px_#1A1A1A]"
                : answeredFlags[i]
                ? "bg-[#A6FFD3]"
                : "bg-white hover:-translate-y-0.5"
            }`}
            data-testid={`player-question-dot-${i}`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <div className="brutal-card space-y-5">
        <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">
          {question.type === "mc" ? "Vyber jednu možnost (a-e)" : question.type === "open" ? "Otevřená odpověď" : question.type === "guess" ? "Tipovací otázka" : "Více odpovědí"}
        </div>
        <p className="text-xl md:text-2xl font-bold" data-testid="player-question-text">{question.text}</p>
        {question.image && (
          <img src={question.image} alt="" className="max-h-72 rounded-lg border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A]" data-testid="player-question-image" />
        )}

        {question.type === "mc" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="mc-options">
            {(question.options || []).map((opt, i) => {
              const letter = "ABCDE"[i];
              const colors = ["#FF5C5C", "#9BF6FF", "#FFB703", "#A6FFD3", "#E0AAFF"];
              const isSelected = (myAnswer || "").toString().toUpperCase() === letter;
              return (
                <button
                  key={i}
                  onClick={() => !locked && save(letter)}
                  disabled={locked || saving}
                  className={`answer-tile ${isSelected ? "selected" : ""}`}
                  style={{ backgroundColor: colors[i % colors.length] }}
                  data-testid={`mc-option-${letter.toLowerCase()}`}
                >
                  <div className="flex items-start gap-3">
                    <span className="mono font-black text-2xl">{letter})</span>
                    <span className="text-base md:text-lg">{opt}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {question.type === "open" && (
          <div className="space-y-2">
            <textarea
              data-testid="open-answer-input"
              className="brutal-input w-full min-h-[120px] resize-y"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => draft !== (typeof myAnswer === "string" ? myAnswer : "") && save(draft)}
              disabled={locked}
              placeholder="Tvoje odpověď…"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">Uloží se automaticky při odkliknutí</span>
              <button onClick={() => save(draft)} disabled={locked || saving} className="brutal-btn bg-[#A6FFD3]" data-testid="open-answer-save">
                Uložit
              </button>
            </div>
          </div>
        )}

        {question.type === "multi" && (
          <div className="space-y-2">
            <textarea
              data-testid="multi-answer-input"
              className="brutal-input w-full min-h-[120px] resize-y"
              value={draftMulti}
              onChange={(e) => setDraftMulti(e.target.value)}
              onBlur={() => {
                const arr = draftMulti.split(",").map((s) => s.trim()).filter(Boolean);
                save(arr);
              }}
              disabled={locked}
              placeholder="Více odpovědí oddělené čárkou, např. Praha, Brno, Ostrava"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">Oddělte čárkou</span>
              <button onClick={() => {
                const arr = draftMulti.split(",").map((s) => s.trim()).filter(Boolean);
                save(arr);
              }} disabled={locked || saving} className="brutal-btn bg-[#A6FFD3]" data-testid="multi-answer-save">
                Uložit
              </button>
            </div>
          </div>
        )}

        {question.type === "guess" && (
          <div className="space-y-2">
            <input
              type="text"
              data-testid="guess-answer-input"
              className="brutal-input w-full text-xl"
              value={draftGuess}
              onChange={(e) => setDraftGuess(e.target.value)}
              onBlur={() => draftGuess !== (typeof myAnswer === "string" ? myAnswer : "") && save(draftGuess)}
              disabled={locked}
              placeholder="Tvůj tip…"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">Hodnocení: 0 / 1 / 2 b. – určuje moderátor</span>
              <button onClick={() => save(draftGuess)} disabled={locked || saving} className="brutal-btn bg-[#A6FFD3]" data-testid="guess-answer-save">
                Uložit
              </button>
            </div>
          </div>
        )}

        {locked && (
          <div className="border-2 border-dashed border-[#1A1A1A] rounded-md bg-[#FFB703]/40 p-3 text-sm font-semibold flex items-center gap-2">
            <Lock className="w-4 h-4" /> Kolo je uzamčeno, odpovědi už nelze měnit.
          </div>
        )}
      </div>

      <div className="flex justify-between">
        <button className="brutal-btn bg-white" onClick={() => setLocalQi(Math.max(0, qi - 1))} disabled={qi === 0} data-testid="player-prev-question">
          <ChevronLeft className="w-4 h-4" /> Předchozí
        </button>
        <button className="brutal-btn bg-white" onClick={() => setLocalQi(Math.min(round.questions.length - 1, qi + 1))} disabled={qi >= round.questions.length - 1} data-testid="player-next-question">
          Další <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const RoundResultsPlayer = ({ state, me }) => {
  const ri = state.current_round;
  const sorted = [...state.players].sort((a, b) => (b.round_scores?.[ri] || 0) - (a.round_scores?.[ri] || 0));
  return (
    <div className="space-y-6">
      <div className="brutal-card bg-[#A6FFD3] text-center">
        <Sparkles className="w-12 h-12 mx-auto mb-2" />
        <h2 className="heading text-3xl md:text-4xl">Kolo {ri + 1} dokončeno</h2>
        <p className="mt-2">Tvé skóre v tomto kole: <strong className="mono text-xl">+{fmtPts(me?.round_scores?.[ri] || 0)}</strong></p>
        <p className="text-sm font-medium mt-1">Celkem: <strong>{fmtPts(me?.total_score || 0)}</strong></p>
      </div>
      <div className="brutal-card">
        <h3 className="heading text-xl mb-3">Žebříček po kole</h3>
        <div className="space-y-2">
          {sorted.map((p, i) => (
            <div key={p.id} className={`flex items-center justify-between p-3 border-2 border-[#1A1A1A] rounded-lg ${p.id === me?.id ? "bg-[#FFF9A6]" : "bg-white"}`}>
              <div className="flex items-center gap-3">
                <span className="mono font-bold text-lg w-6">{i + 1}.</span>
                <span className="font-bold">{p.nickname}</span>
              </div>
              <span className="mono font-bold">{fmtPts(p.total_score)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const FinalScreen = ({ state, me }) => {
  const sorted = [...state.players].sort((a, b) => (b.total_score || 0) - (a.total_score || 0));
  const myRank = sorted.findIndex((p) => p.id === me?.id) + 1;
  return (
    <div className="space-y-6">
      <div className="brutal-card bg-[#FFB703] text-center">
        <Trophy className="w-16 h-16 mx-auto mb-3" />
        <h2 className="heading text-4xl md:text-5xl">KONEC KVÍZU</h2>
        <p className="mt-3 text-xl">Tvé umístění: <strong>{myRank}.</strong> · {fmtPts(me?.total_score)} bodů</p>
      </div>
      <div className="brutal-card">
        <h3 className="heading text-2xl mb-3">Finální žebříček</h3>
        {sorted.map((p, i) => (
          <div key={p.id} className={`flex items-center justify-between p-3 border-2 border-[#1A1A1A] rounded-lg mb-2 ${p.id === me?.id ? "bg-[#A6FFD3]" : "bg-white"}`}>
            <div className="flex items-center gap-3">
              <span className="mono font-black text-2xl w-8">{i + 1}</span>
              <span className="font-black text-lg">{p.nickname}</span>
            </div>
            <span className="mono font-bold text-xl">{fmtPts(p.total_score)} b.</span>
          </div>
        ))}
      </div>
      <a href="/" className="brutal-btn bg-[#9BF6FF] inline-flex" data-testid="player-back-home">Zpět na úvod</a>
    </div>
  );
};
