// Some descriptions still hold research notes ("Request menu", "Verify address"). Readers should not see those.
const NOTE = /\b(request|verify|recheck|confirm(?:ed|ation)?|seed research|admin review|indicative|third-party|secondary report|typical item listed|create separate|model vendors)\b/i;

export function publicDescription(text) {
  const kept = String(text || '')
    .split(/(?<=[.;])\s+/)
    .map((s) => s.trim())
    .filter((s) => s && !NOTE.test(s))
    .join(' ')
    .replace(/;$/, '.');
  return kept && !/[.!?]$/.test(kept) ? `${kept}.` : kept;
}
