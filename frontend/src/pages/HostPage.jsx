import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  getState, hostStart, hostNavigate, hostLockRound,
  hostGrade, hostShowResults, hostNextRound
} from "@/lib/api";
import { fmtPts } from "@/lib/format";
import {
  ChevronLeft, ChevronRight, Lock, Trophy, ArrowRight,
  Check, X, Copy, Users, Loader2, Home
} from "lucide-react";

const POLL_MS = 1500;

const findAnswer = (player, ri, qi) =>
  (player.answers || []).find((a) => a.round_index === ri && a.question_index === qi);

export default function HostPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [hostToken] = useState(() => localStorage.getItem(`host_token_${code}`));
  const [state, setState] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hostToken) {
      toast.error("Tato místnost nepatří tomuto prohlížeči. Přihlas se jako hráč nebo vytvoř novou.");
      navigate("/");
      return;
    }
    let active = true;
    const tick = async () => {
      try {
        const s = await getState(code, hostToken);
        if (active) setState(s);
      } catch (e) {
        if (active) setErr(e.response?.data?.detail || e.message);
      }
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => { active = false; clearInterval(id); };
  }, [code, hostToken, navigate]);

  if (err) return <ErrorView msg={err} />;
  if (!state) return <Loading />;

  const round = state.rounds[state.current_round];
  const question = round?.questions[state.current_question];

  const act = async (fn) => {
    setBusy(true);
    try { await fn(); } catch (e) { toast.error(e.response?.data?.detail || e.message); }
    finally { setBusy(false); }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(state.code);
      toast.success("Kód zkopírován");
    } catch {
      toast.error("Nelze zkopírovat");
    }
  };

  return (
    <div className="min-h-screen pb-16">
      <header className="border-b-2 border-[#1A1A1A] bg-white sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <button className="brutal-btn bg-white" onClick={() => navigate("/")} data-testid="back-home">
              <Home className="w-4 h-4" />
            </button>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">Moderátor · {state.title}</div>
              <div className="heading text-2xl">{phaseLabel(state.phase)}</div>
            </div>
          </div>
          <button onClick={copyCode} className="brutal-btn bg-[#A6FFD3]" data-testid="copy-code-button">
            <span className="mono text-xl tracking-[0.3em]">{state.code}</span>
            <Copy className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {state.phase === "lobby" && (
          <Lobby state={state} onStart={() => act(() => hostStart(code, hostToken))} busy={busy} />
        )}

        {state.phase === "playing" && question && (
          <QuestionDisplay
            state={state}
            round={round}
            question={question}
            onPrev={() => state.current_question > 0 && act(() => hostNavigate(code, hostToken, state.current_question - 1))}
            onNext={() => state.current_question < round.questions.length - 1 && act(() => hostNavigate(code, hostToken, state.current_question + 1))}
            onJump={(i) => act(() => hostNavigate(code, hostToken, i))}
            onLock={() => act(() => hostLockRound(code, hostToken))}
            busy={busy}
          />
        )}

        {state.phase === "grading" && (
          <GradingPanel
            state={state}
            round={round}
            onGrade={(playerId, ri, qi, points) => act(() => hostGrade(code, hostToken, playerId, ri, qi, points))}
            onShowResults={() => act(() => hostShowResults(code, hostToken))}
            busy={busy}
          />
        )}

        {state.phase === "round_results" && (
          <RoundResults
            state={state}
            onNext={() => act(() => hostNextRound(code, hostToken))}
            busy={busy}
          />
        )}

        {state.phase === "final" && <FinalResults state={state} />}
      </main>
    </div>
  );
}

function phaseLabel(p) {
  return {
    lobby: "Čekárna",
    playing: "Hra běží",
    grading: "Vyhodnocení kola",
    round_results: "Výsledky kola",
    final: "Celkové výsledky",
  }[p] || p;
}

const Loading = () => (
  <div className="min-h-screen flex items-center justify-center">
    <Loader2 className="w-8 h-8 animate-spin" />
  </div>
);

const ErrorView = ({ msg }) => (
  <div className="min-h-screen flex items-center justify-center p-6">
    <div className="brutal-card max-w-md">
      <h2 className="heading text-3xl mb-2">Chyba</h2>
      <p className="text-sm text-[#4D4D4D]">{msg}</p>
      <a href="/" className="brutal-btn bg-[#FF5C5C] mt-4 inline-flex">Zpět na úvod</a>
    </div>
  </div>
);

const Lobby = ({ state, onStart, busy }) => (
  <div className="space-y-6">
    <div className="brutal-card bg-[#A6FFD3]" data-testid="host-lobby-card">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider mb-1">Kód místnosti</div>
          <div className="mono text-5xl md:text-7xl font-bold tracking-[0.3em]">{state.code}</div>
          <p className="mt-3 text-sm font-semibold">Hráči zadají kód na hlavní stránce po připojení na stejnou WiFi (nebo přímo URL).</p>
        </div>
        <button
          className="brutal-btn bg-[#FF5C5C] text-lg py-4 px-8"
          onClick={onStart}
          disabled={busy || !state.players?.length}
          data-testid="host-start-button"
        >
          <ArrowRight className="w-5 h-5" /> Spustit hru
        </button>
      </div>
    </div>

    <div className="brutal-card">
      <div className="flex items-center gap-2 mb-4">
        <Users className="w-5 h-5" />
        <h3 className="heading text-2xl">Připojení hráči ({state.players?.length || 0})</h3>
      </div>
      {state.players?.length ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3" data-testid="player-list">
          {state.players.map((p) => (
            <div key={p.id} className="border-2 border-[#1A1A1A] rounded-lg bg-[#FFF9A6] shadow-[3px_3px_0px_#1A1A1A] p-3 text-center font-bold">
              {p.nickname}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[#4D4D4D] font-medium text-sm">Zatím nikdo. Sdílej kód.</p>
      )}
    </div>
  </div>
);

const QuestionDisplay = ({ state, round, question, onPrev, onNext, onJump, onLock, busy }) => {
  const qi = state.current_question;
  const ri = state.current_round;
  const answeredCount = state.players.reduce((sum, p) => {
    const a = findAnswer(p, ri, qi);
    return sum + (a && a.answer !== "" && a.answer != null && (Array.isArray(a.answer) ? a.answer.length > 0 : true) ? 1 : 0);
  }, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">
            Kolo {ri + 1} z {state.rounds_count} · Otázka {qi + 1} z {round.questions.length}
          </div>
          <h2 className="heading text-3xl md:text-4xl">{round.title}</h2>
        </div>
        <button className="brutal-btn bg-[#FFB703]" onClick={onLock} disabled={busy} data-testid="lock-round-button">
          <Lock className="w-4 h-4" /> Uzamknout kolo
        </button>
      </div>

      <div className="brutal-card bg-white space-y-5">
        <div className="flex flex-wrap gap-2">
          {round.questions.map((_, i) => (
            <button
              key={i}
              onClick={() => onJump(i)}
              className={`w-10 h-10 border-2 border-[#1A1A1A] rounded-md font-bold text-sm transition-all ${
                i === qi ? "bg-[#FF5C5C] shadow-[3px_3px_0px_#1A1A1A]" : "bg-white hover:-translate-y-0.5"
              }`}
              data-testid={`host-question-nav-${i}`}
            >
              {i + 1}
            </button>
          ))}
        </div>

        <div className="border-t-2 border-dashed border-[#1A1A1A] pt-5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D] mb-2">
            {question.type === "mc" ? "Výběr a–e" : question.type === "open" ? "Otevřená" : question.type === "guess" ? "Tipovací (0/1/2 b.)" : "Více odpovědí"}
          </div>
          <p className="text-xl md:text-2xl font-bold mb-4" data-testid="host-question-text">{question.text}</p>
          {question.image && (
            <img src={question.image} alt="" className="mb-4 max-h-72 rounded-lg border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A]" />
          )}
          {question.type === "mc" && question.options && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {question.options.map((opt, i) => {
                const letter = "ABCDE"[i];
                const isCorrect = (question.correct || "").toUpperCase() === letter;
                return (
                  <div key={i} className={`p-4 border-2 border-[#1A1A1A] rounded-lg font-semibold flex items-start gap-3 ${isCorrect ? "bg-[#A6FFD3]" : "bg-[#F4F4F5]"}`}>
                    <span className="mono font-bold text-lg">{letter})</span>
                    <span>{opt}</span>
                    {isCorrect && <Check className="w-5 h-5 ml-auto" />}
                  </div>
                );
              })}
            </div>
          )}
          {question.note && question.type !== "mc" && (
            <div className="mt-3 p-3 border-2 border-dashed border-[#1A1A1A] rounded-md bg-[#FFF9A6] text-sm font-medium">
              Poznámka pro hodnocení: {question.note}
            </div>
          )}
        </div>

        <div className="border-t-2 border-dashed border-[#1A1A1A] pt-5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D] mb-2">
            Odpovědělo: {answeredCount} / {state.players.length}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {state.players.map((p) => {
              const a = findAnswer(p, ri, qi);
              const has = a && a.answer != null && a.answer !== "" && (!Array.isArray(a.answer) || a.answer.length > 0);
              return (
                <div key={p.id} className={`text-sm font-bold border-2 border-[#1A1A1A] rounded-md px-3 py-2 ${has ? "bg-[#A6FFD3]" : "bg-white"}`}>
                  {p.nickname} {has ? "✓" : "…"}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex justify-between gap-3">
        <button className="brutal-btn bg-white" onClick={onPrev} disabled={qi === 0 || busy} data-testid="host-prev-question">
          <ChevronLeft className="w-4 h-4" /> Předchozí
        </button>
        <button className="brutal-btn bg-white" onClick={onNext} disabled={qi >= round.questions.length - 1 || busy} data-testid="host-next-question">
          Další <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const GradingPanel = ({ state, round, onGrade, onShowResults, busy }) => {
  const ri = state.current_round;
  const toGrade = round.questions
    .map((q, qi) => ({ q, qi }))
    .filter(({ q }) => q.type !== "mc");

  const allGraded = state.players.every((p) =>
    toGrade.every(({ qi }) => {
      const a = findAnswer(p, ri, qi);
      return a && typeof a.points === "number";
    })
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="heading text-3xl md:text-4xl">Hodnocení – Kolo {ri + 1}</h2>
        <button className="brutal-btn bg-[#FF5C5C]" onClick={onShowResults} disabled={busy} data-testid="show-results-button">
          {allGraded ? "Zobrazit výsledky" : "Zobrazit (i nehodnocené)"} <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {round.questions.map((q, qi) => {
        if (q.type === "mc") {
          return (
            <div key={qi} className="brutal-card bg-[#A6FFD3]/40">
              <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">Otázka {qi + 1} · Auto-hodnoceno (a-e)</div>
              <p className="font-bold mt-1">{q.text}</p>
              <div className="text-sm mt-2"><strong>Správně:</strong> {q.correct}</div>
              <div className="mt-3 grid grid-cols-2 md:grid-cols-3 gap-2">
                {state.players.map((p) => {
                  const a = findAnswer(p, ri, qi);
                  const ok = a?.points === 1;
                  return (
                    <div key={p.id} className={`px-3 py-2 border-2 border-[#1A1A1A] rounded-md text-sm font-semibold ${ok ? "bg-[#A6FFD3]" : "bg-white"}`}>
                      {p.nickname}: {a?.answer ?? "—"} {ok ? "✓" : "✗"}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }
        return (
          <div key={qi} className="brutal-card">
            <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D]">
              Otázka {qi + 1} · {q.type === "open" ? "Otevřená" : "Více odpovědí"}
            </div>
            <p className="font-bold mt-1 text-lg">{q.text}</p>
            {q.note && <div className="mt-2 text-sm bg-[#FFF9A6] border-2 border-dashed border-[#1A1A1A] rounded px-3 py-2">Poznámka: {q.note}</div>}

            <div className="mt-4 border-2 border-[#1A1A1A] rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[#F4F4F5] border-b-2 border-[#1A1A1A]">
                  <tr>
                    <th className="text-left p-3 font-bold uppercase text-xs tracking-wider">Hráč</th>
                    <th className="text-left p-3 font-bold uppercase text-xs tracking-wider">Odpověď</th>
                    <th className="text-right p-3 font-bold uppercase text-xs tracking-wider">Hodnocení</th>
                  </tr>
                </thead>
                <tbody>
                  {state.players.map((p) => {
                    const a = findAnswer(p, ri, qi);
                    const val = a?.answer;
                    const pts = a?.points;
                    const scale = q.type === "guess" ? [0, 1, 2] : [0, 0.5, 1];
                    const fmt = (n) => (Number.isInteger(n) ? `${n}` : n.toString().replace(".", ","));
                    const colorFor = (n) => {
                      if (n === 0) return "bg-[#FF5C5C] text-white";
                      const max = scale[scale.length - 1];
                      if (n === max) return "bg-[#4CAF50] text-white";
                      return "bg-[#FFB703]";
                    };
                    return (
                      <tr key={p.id} className="border-b border-[#1A1A1A]/30 last:border-0">
                        <td className="p-3 font-bold align-top">{p.nickname}</td>
                        <td className="p-3 font-medium whitespace-pre-wrap align-top">
                          {val == null || val === "" || (Array.isArray(val) && val.length === 0) ? <em className="text-[#4D4D4D]">— bez odpovědi —</em> : (Array.isArray(val) ? val.join(", ") : String(val))}
                        </td>
                        <td className="p-3 text-right align-top">
                          <div className="inline-flex gap-1 flex-wrap justify-end">
                            {scale.map((n) => (
                              <button
                                key={n}
                                onClick={() => onGrade(p.id, ri, qi, n)}
                                disabled={busy}
                                className={`px-3 py-1.5 border-2 border-[#1A1A1A] rounded-md font-bold text-xs min-w-[44px] ${pts === n ? colorFor(n) : "bg-white hover:-translate-y-0.5"} transition-all`}
                                data-testid={`grade-${fmt(n).replace(",", "-")}-${p.id}-${qi}`}
                              >
                                {fmt(n)} b.
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const RoundResults = ({ state, onNext, busy }) => {
  const ri = state.current_round;
  const sorted = [...state.players].sort(
    (a, b) => (b.round_scores?.[ri] || 0) - (a.round_scores?.[ri] || 0)
  );
  const isFinalRound = ri + 1 >= state.rounds_count;
  return (
    <div className="space-y-6">
      <h2 className="heading text-3xl md:text-4xl">Výsledky kola {ri + 1}</h2>
      <div className="brutal-card">
        <div className="space-y-2">
          {sorted.map((p, i) => (
            <div key={p.id} className="flex items-center justify-between p-3 border-2 border-[#1A1A1A] rounded-lg bg-white">
              <div className="flex items-center gap-3">
                <span className="mono font-bold text-xl w-8">{i + 1}.</span>
                <span className="font-bold">{p.nickname}</span>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm text-[#4D4D4D]">Celkem: <strong>{fmtPts(p.total_score)}</strong></span>
                <span className="mono font-bold text-2xl bg-[#A6FFD3] px-3 py-1 border-2 border-[#1A1A1A] rounded-md">
                  +{fmtPts(p.round_scores?.[ri] || 0)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <button className="brutal-btn bg-[#FF5C5C] text-lg py-4 w-full" onClick={onNext} disabled={busy} data-testid="next-round-button">
        {isFinalRound ? "Zobrazit finální výsledky" : `Začít kolo ${ri + 2}`} <ArrowRight className="w-5 h-5" />
      </button>
    </div>
  );
};

const FinalResults = ({ state }) => {
  const sorted = [...state.players].sort((a, b) => (b.total_score || 0) - (a.total_score || 0));
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Trophy className="w-10 h-10" />
        <h2 className="heading text-4xl md:text-5xl">FINÁLNÍ ŽEBŘÍČEK</h2>
      </div>
      <div className="brutal-card">
        {sorted.map((p, i) => {
          const medals = ["#FFD700", "#C0C0C0", "#CD7F32"];
          const bg = i < 3 ? medals[i] : "#FFFFFF";
          return (
            <div key={p.id} className="flex items-center justify-between p-4 border-2 border-[#1A1A1A] rounded-lg mb-3" style={{ background: bg }}>
              <div className="flex items-center gap-4">
                <span className="mono font-black text-3xl">{i + 1}</span>
                <span className="font-black text-xl">{p.nickname}</span>
              </div>
              <span className="mono font-bold text-3xl">{fmtPts(p.total_score)} b.</span>
            </div>
          );
        })}
      </div>
      <a href="/" className="brutal-btn bg-[#9BF6FF] inline-flex" data-testid="back-home-button">Zpět na úvod</a>
    </div>
  );
};
