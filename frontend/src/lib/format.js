// Format a numeric score for Czech display: 0.5 -> "0,5", 4 -> "4"
export const fmtPts = (n) => {
  if (n == null || isNaN(n)) return "0";
  const num = Number(n);
  // remove trailing .0 if integer
  const s = Number.isInteger(num) ? String(num) : String(num);
  return s.replace(".", ",");
};
