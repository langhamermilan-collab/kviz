// Sample 5-round, 10-question structure with all 3 question types
export const SAMPLE_QUIZ = {
  title: "Ukázkový kvíz",
  rounds: Array.from({ length: 5 }, (_, ri) => ({
    title: `Kolo ${ri + 1}`,
    questions: Array.from({ length: 10 }, (_, qi) => {
      const mod = qi % 3;
      if (mod === 0) {
        return {
          type: "mc",
          text: `K${ri + 1} – Otázka ${qi + 1}: Vyber správnou možnost.`,
          options: ["Možnost A", "Možnost B", "Možnost C", "Možnost D", "Možnost E"],
          correct: "A",
        };
      }
      if (mod === 1) {
        return {
          type: "open",
          text: `K${ri + 1} – Otázka ${qi + 1}: Odpověz vlastními slovy.`,
          note: "Hodnotí moderátor",
        };
      }
      return {
        type: "multi",
        text: `K${ri + 1} – Otázka ${qi + 1}: Vyjmenuj 3 položky (oddělené čárkou).`,
        note: "Hodnotí moderátor",
      };
    }),
  })),
};
