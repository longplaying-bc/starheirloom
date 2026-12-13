// Small powers traits can have beyond bonuses: read from the trait sheets of one person.
const sheets = (c, content) => (c?.traits ?? []).map((t) => content?.traits?.[t]).filter(Boolean);

export const hasPower = (c, content, field) => sheets(c, content).some((s) => s[field]);
// Adds up a number field over a person's traits (e.g. lifespan: +10 and -10 cancel out).
export const sumPower = (c, content, field) => sheets(c, content).reduce((n, s) => n + (s[field] ?? 0), 0);
export const maxPower = (c, content, field, base = 0) => Math.max(base, ...sheets(c, content).map((s) => s[field] ?? base));
export const firstWith = (c, content, field) => sheets(c, content).find((s) => s[field]);

// Mood stays 0..10, and never below a "mood floor" trait (Cheerful).
export function settleMood(c, content) {
  c.mood = Math.max(0, Math.min(10, c.mood), Math.min(10, maxPower(c, content, 'moodFloor')));
}
// How much a person eats: 1, or the product of their "eats:" traits (Glutton 2, Light Eater 0.5).
export const appetite = (c, content) => sheets(c, content).reduce((n, s) => n * (s.eats ?? 1), 1);
