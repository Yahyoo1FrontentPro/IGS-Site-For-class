/**
 * Converts raw LaTeX expressions (like $y = 2 \cdot (-3) - 4$, \frac{a}{b}, \sqrt{x})
 * into clean, natural, human-readable Unicode math so students never see raw backslashes or $.
 */
function replaceMathTokens(expr: string): string {
  let out = expr;

  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}, \textbf{...}, \operatorname{...}
  for (let pass = 0; pass < 3; pass++) {
    out = out.replace(
      /\\(?:text|mathrm|mathbf|textbf|mathit|operatorname)\{([^{}]*)\}/g,
      "$1"
    );
    // Convert \frac{a}{b} -> a/b (or (a)/(b) if compound)
    out = out.replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, num: string, den: string) => {
      const cleanNum = num.trim();
      const cleanDen = den.trim();
      const n = /[+\-\s]/.test(cleanNum) ? `(${cleanNum})` : cleanNum;
      const d = /[+\-\s]/.test(cleanDen) ? `(${cleanDen})` : cleanDen;
      return `${n}/${d}`;
    });
    // Convert \sqrt{a} -> √(a) or √a
    out = out.replace(/\\sqrt\{([^{}]+)\}/g, (_, inner: string) => {
      const c = inner.trim();
      return c.length <= 2 ? `√${c}` : `√(${c})`;
    });
  }

  // Common LaTeX symbols -> clean Unicode
  const replacements: [RegExp, string][] = [
    [/\\cdot\b/g, " × "],
    [/\\times\b/g, " × "],
    [/\\div\b/g, " ÷ "],
    [/\\pm\b/g, " ± "],
    [/\\mp\b/g, " ∓ "],
    [/\\leq?\b/g, " ≤ "],
    [/\\geq?\b/g, " ≥ "],
    [/\\neq?\b/g, " ≠ "],
    [/\\approx\b/g, " ≈ "],
    [/\\equiv\b/g, " ≡ "],
    [/\\infty\b/g, "∞"],
    [/\\pi\b/g, "π"],
    [/\\theta\b/g, "θ"],
    [/\\alpha\b/g, "α"],
    [/\\beta\b/g, "β"],
    [/\\Delta\b/g, "Δ"],
    [/\\delta\b/g, "δ"],
    [/\\sum\b/g, "Σ"],
    [/\\rightarrow\b|\\to\b/g, " → "],
    [/\\Rightarrow\b/g, " ⇒ "],
    [/\\leftarrow\b/g, " ← "],
    [/\\leftrightarrow\b/g, " ↔ "],
    [/\\circ\b|\\degree\b/g, "°"],
    [/\^\\circ/g, "°"],
    [/\\left\b|\\right\b/g, ""],
    [/\\[,;:!]/g, " "],
    [/\\quad\b|\\qquad\b/g, "  "],
    [/\\sin\b/g, "sin"],
    [/\\cos\b/g, "cos"],
    [/\\tan\b/g, "tan"],
    [/\\log\b/g, "log"],
    [/\\ln\b/g, "ln"],
    [/\^2\b|\^\{2\}/g, "²"],
    [/\^3\b|\^\{3\}/g, "³"],
    [/\^\{([^{}]+)\}/g, "^($1)"],
    [/_\{([^{}]+)\}/g, "_$1"],
  ];

  for (const [pattern, rep] of replacements) {
    out = out.replace(pattern, rep);
  }

  // Collapse extra spaces cleanly while preserving operators
  out = out.replace(/[ \t]{2,}/g, " ").trim();
  return out;
}

export function cleanLatexToReadableMath(raw: string): string {
  if (!raw) return raw;

  // Preserve fenced code blocks untouched
  const blocks = raw.split(/(```[\s\S]*?```)/g);
  return blocks
    .map((block) => {
      if (block.startsWith("```") && block.endsWith("```")) {
        return block;
      }

      let txt = block;

      // 1. Display math $$ ... $$ and \[ ... \]
      txt = txt.replace(/\$\$([\s\S]+?)\$\$/g, (_, inner: string) =>
        replaceMathTokens(inner)
      );
      txt = txt.replace(/\\\[([\s\S]+?)\\\]/g, (_, inner: string) =>
        replaceMathTokens(inner)
      );

      // 2. Inline math \( ... \)
      txt = txt.replace(/\\\((.+?)\\\)/g, (_, inner: string) =>
        replaceMathTokens(inner)
      );

      // 3. Inline math $ ... $ (single line, non-empty, avoid matching currency like "$5 and $10")
      txt = txt.replace(/\$([^\n$]+?)\$/g, (full, inner: string) => {
        const trimmed = inner.trim();
        if (!trimmed) return full;
        return replaceMathTokens(trimmed);
      });

      // 4. Catch any stray LaTeX commands left outside dollar signs
      if (/\\(?:cdot|times|div|frac|dfrac|sqrt|leq|geq|neq|pm|approx|pi|rightarrow|Rightarrow|left|right|text)\b/.test(txt)) {
        txt = replaceMathTokens(txt);
      }

      return txt;
    })
    .join("");
}
