import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { createGame, joinGame } from "@/lib/api";
import { SAMPLE_QUIZ } from "@/lib/sample";
import { Sparkles, Users, Upload, FileJson, PlayCircle, Download } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

const Header = () => (
  <header className="border-b-2 border-[#1A1A1A] bg-white">
    <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-[#FF5C5C] border-2 border-[#1A1A1A] rounded-lg shadow-[3px_3px_0px_#1A1A1A] flex items-center justify-center">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <div className="heading text-2xl leading-none">KVÍZ.LAN</div>
          <div className="text-xs font-medium text-[#4D4D4D]">Sdílený kvíz pro celou partu</div>
        </div>
      </div>
      <div className="hidden sm:flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#4D4D4D]">
        <Users className="w-4 h-4" /> Multiplayer · WiFi · Bez instalace
      </div>
    </div>
  </header>
);

const CreateCard = ({ onCreated }) => {
  const [title, setTitle] = useState("Můj kvíz");
  const [parsedRounds, setParsedRounds] = useState(null);
  const [parsedSummary, setParsedSummary] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (file.name.endsWith(".json")) {
        const data = JSON.parse(text);
        const rounds = data.rounds || data;
        if (!Array.isArray(rounds)) throw new Error("Očekáván JSON s polem 'rounds' nebo přímo polem kol");
        if (data.title) setTitle(data.title);
        setParsedRounds(rounds);
        setParsedSummary(`${rounds.length} kol · ${rounds.reduce((s, r) => s + (r.questions?.length || 0), 0)} otázek`);
      } else if (file.name.endsWith(".csv")) {
        const rounds = parseCSV(text);
        setParsedRounds(rounds);
        setParsedSummary(`${rounds.length} kol · ${rounds.reduce((s, r) => s + r.questions.length, 0)} otázek`);
      } else {
        toast.error("Podporované formáty: .json nebo .csv");
      }
      toast.success("Otázky načteny");
    } catch (err) {
      toast.error("Chyba parsování: " + err.message);
    }
  };

  const useSample = () => {
    setParsedRounds(SAMPLE_QUIZ.rounds);
    setTitle(SAMPLE_QUIZ.title);
    setParsedSummary(`${SAMPLE_QUIZ.rounds.length} kol · ${SAMPLE_QUIZ.rounds.reduce((s, r) => s + r.questions.length, 0)} otázek (ukázka)`);
    toast.success("Načtena ukázková sada");
  };

  const onCreate = async () => {
    if (!parsedRounds) { toast.error("Nahraj otázky nebo načti ukázku"); return; }
    setLoading(true);
    try {
      const data = await createGame({ title, rounds: parsedRounds });
      // store host token in localStorage scoped by code
      localStorage.setItem(`host_token_${data.code}`, data.host_token);
      onCreated(data.code);
    } catch (e) {
      toast.error("Nepodařilo se vytvořit hru: " + (e.response?.data?.detail || e.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="brutal-card flex flex-col gap-5" data-testid="create-game-card">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 bg-[#A6FFD3] border-2 border-[#1A1A1A] rounded-lg flex items-center justify-center">
          <PlayCircle className="w-6 h-6" />
        </div>
        <h2 className="heading text-3xl md:text-4xl">VYTVOŘIT HRU</h2>
      </div>
      <p className="text-sm text-[#4D4D4D] font-medium">Jako moderátor nahraješ své otázky a dostaneš kód místnosti pro ostatní.</p>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-bold uppercase tracking-wider">Název kvízu</label>
        <input
          data-testid="quiz-title-input"
          className="brutal-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
          <FileJson className="w-4 h-4" /> Otázky (JSON / CSV)
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <label className="brutal-btn bg-[#9BF6FF] cursor-pointer flex-1" data-testid="upload-questions-label">
            <Upload className="w-4 h-4" />
            Nahrát soubor
            <input type="file" accept=".json,.csv" className="hidden" onChange={handleFile} data-testid="upload-questions-input" />
          </label>
          <button type="button" className="brutal-btn bg-white" onClick={useSample} data-testid="use-sample-button">
            Použít ukázku
          </button>
        </div>
        {parsedSummary && (
          <div className="text-xs font-semibold text-[#4D4D4D]" data-testid="parsed-summary">{parsedSummary} ✓</div>
        )}
      </div>

      <button
        data-testid="create-game-button"
        className="brutal-btn bg-[#FF5C5C] text-base md:text-lg py-4"
        onClick={onCreate}
        disabled={loading || !parsedRounds}
      >
        {loading ? "Vytvářím..." : "VYTVOŘIT MÍSTNOST"}
      </button>

      <details className="text-xs">
        <summary className="cursor-pointer font-bold uppercase tracking-wider text-[#4D4D4D]">Formát souborů</summary>
        <div className="mt-2 space-y-2">
          <p><strong>Typy otázek:</strong> <code>mc</code> (a–e, auto, 1 b.), <code>open</code> (host hodnotí 0 / 0,5 / 1 b.), <code>multi</code> (host hodnotí 0 / 0,5 / 1 b.), <code>guess</code> (tipovací, host hodnotí 0 / 1 / 2 b.)</p>
          <p><strong>JSON</strong>: <code>{`{ "title": "...", "rounds": [{ "title": "Kolo 1", "questions": [{"type":"mc","text":"...","options":["A","B"],"correct":"A","image":"https://..."}, {"type":"open","text":"...","note":"správně"}, {"type":"multi","text":"..."}, {"type":"guess","text":"V jakém roce..."}] }] }`}</code></p>
          <p><strong>CSV sloupce</strong>: <code>round,type,text,option_a,option_b,option_c,option_d,option_e,correct,note,image</code></p>
          <p><strong>Obrázky</strong>: pole <code>image</code> musí být veřejná URL (např. odkaz z imgur.com nebo jakékoli hostované URL na .png/.jpg).</p>
        </div>
      </details>

      <div className="border-t-2 border-dashed border-[#1A1A1A] pt-4">
        <div className="text-xs font-bold uppercase tracking-wider text-[#4D4D4D] mb-2 flex items-center gap-2">
          <Download className="w-4 h-4" /> Stáhnout šablony
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <a href={`${BACKEND_URL}/api/templates/sablona-prazdna.json`} download className="brutal-btn bg-white text-xs py-2" data-testid="download-blank-json">
            <Download className="w-3.5 h-3.5" /> Prázdná šablona (JSON)
          </a>
          <a href={`${BACKEND_URL}/api/templates/sablona-prazdna.csv`} download className="brutal-btn bg-white text-xs py-2" data-testid="download-blank-csv">
            <Download className="w-3.5 h-3.5" /> Prázdná šablona (CSV)
          </a>
          <a href={`${BACKEND_URL}/api/templates/priklad-vyplneny.json`} download className="brutal-btn bg-[#FFF9A6] text-xs py-2" data-testid="download-example-json">
            <Download className="w-3.5 h-3.5" /> Vyplněný příklad (JSON)
          </a>
          <a href={`${BACKEND_URL}/api/templates/NAVOD.md`} download className="brutal-btn bg-[#9BF6FF] text-xs py-2" data-testid="download-readme">
            <Download className="w-3.5 h-3.5" /> Návod (MD)
          </a>
        </div>
      </div>
    </div>
  );
};

// CSV parser: columns: round,type,text,option_a..e,correct,note
function parseCSV(text) {
  const rows = text.trim().split(/\r?\n/).map((line) => {
    // simple CSV parsing with quoted-field support
    const out = [];
    let cur = "", inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++; } else { inQ = !inQ; }
      } else if (c === "," && !inQ) { out.push(cur); cur = ""; }
      else { cur += c; }
    }
    out.push(cur);
    return out;
  });
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (n) => header.indexOf(n);
  const roundsMap = {};
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((c) => !c.trim())) continue;
    const rnum = parseInt(row[idx("round")] || "1", 10);
    const type = (row[idx("type")] || "open").trim();
    const q = { type, text: row[idx("text")] || "" };
    if (type === "mc") {
      q.options = ["option_a", "option_b", "option_c", "option_d", "option_e"]
        .map((c) => (idx(c) >= 0 ? row[idx(c)] : ""))
        .filter((v) => v && v.trim().length > 0);
      q.correct = (row[idx("correct")] || "").trim().toUpperCase();
    }
    const noteI = idx("note");
    if (noteI >= 0 && row[noteI]) q.note = row[noteI];
    const imgI = idx("image");
    if (imgI >= 0 && row[imgI]) q.image = row[imgI];
    if (!roundsMap[rnum]) roundsMap[rnum] = { title: `Kolo ${rnum}`, questions: [] };
    roundsMap[rnum].questions.push(q);
  }
  return Object.keys(roundsMap).sort((a, b) => +a - +b).map((k) => roundsMap[k]);
}

const JoinCard = ({ onJoin }) => {
  const [code, setCode] = useState("");
  const [nickname, setNickname] = useState("");
  const [loading, setLoading] = useState(false);

  const handleJoin = async () => {
    const c = code.trim().toUpperCase();
    const n = nickname.trim();
    if (!c) { toast.error("Zadej kód místnosti"); return; }
    if (!n) { toast.error("Zadej přezdívku"); return; }
    setLoading(true);
    try {
      const data = await joinGame(c, n);
      localStorage.setItem(`player_token_${c}`, data.token);
      localStorage.setItem(`player_id_${c}`, data.player_id);
      localStorage.setItem(`player_nickname_${c}`, data.nickname);
      onJoin(c);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Nepodařilo se připojit");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="brutal-card flex flex-col gap-5" data-testid="join-game-card">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 bg-[#9BF6FF] border-2 border-[#1A1A1A] rounded-lg flex items-center justify-center">
          <Users className="w-6 h-6" />
        </div>
        <h2 className="heading text-3xl md:text-4xl">PŘIPOJIT SE</h2>
      </div>
      <p className="text-sm text-[#4D4D4D] font-medium">Zadej kód místnosti od moderátora a přezdívku.</p>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-bold uppercase tracking-wider">Kód místnosti</label>
        <input
          data-testid="room-code-input"
          className="brutal-input mono text-2xl tracking-[0.4em] text-center uppercase"
          value={code}
          maxLength={6}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="ABCD2"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-bold uppercase tracking-wider">Přezdívka</label>
        <input
          data-testid="nickname-input"
          className="brutal-input"
          value={nickname}
          maxLength={20}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="např. Pepa"
        />
      </div>

      <button
        data-testid="join-game-button"
        className="brutal-btn bg-[#A6FFD3] text-base md:text-lg py-4"
        onClick={handleJoin}
        disabled={loading}
      >
        {loading ? "Připojuji..." : "VSTOUPIT DO HRY"}
      </button>
    </div>
  );
};

export default function Landing() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-10 md:py-14">
        <div className="mb-10 md:mb-14">
          <h1 className="heading text-5xl md:text-7xl font-black tracking-tighter uppercase leading-[0.9]" data-testid="landing-title">
            Spusť kvíz.<br />
            <span className="bg-[#FF5C5C] text-white px-3 inline-block border-2 border-[#1A1A1A] shadow-[6px_6px_0px_#1A1A1A] mt-3">5 kol</span>{" "}
            <span className="bg-[#A6FFD3] px-3 inline-block border-2 border-[#1A1A1A] shadow-[6px_6px_0px_#1A1A1A] mt-3">10 otázek</span>{" "}
            <span className="bg-[#9BF6FF] px-3 inline-block border-2 border-[#1A1A1A] shadow-[6px_6px_0px_#1A1A1A] mt-3">tvoje pravidla</span>
          </h1>
          <p className="mt-6 text-base md:text-lg text-[#4D4D4D] font-medium max-w-2xl">
            Vytvoř místnost, hosté se připojí na svých noteboocích a hraj kvíz dohromady. Volitelně se k otázkám během kola můžeš vracet a měnit odpovědi.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <CreateCard onCreated={(code) => navigate(`/host/${code}`)} />
          <JoinCard onJoin={(code) => navigate(`/play/${code}`)} />
        </div>
      </main>
      <footer className="border-t-2 border-[#1A1A1A] bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 text-xs font-semibold text-[#4D4D4D] uppercase tracking-wider">
          Postaveno pro WiFi LAN parties · made with brutality
        </div>
      </footer>
    </div>
  );
}
