// Small powers traits can have beyond bonuses: read from the trait sheets of one person.
const sheets = (c, content) => (c?.traits ?? []).map((t) => content?.traits?.[t]).filter(Boolean);

export const hasPower = (c, content, field) => sheets(c, content).some((s) => s[field]);
// Adds up a number field over a person's traits (e.g. lifespan: +10 and -10 cancel out).
export const sumPower = (c, content, field) => sheets(c, content).reduce((n, s) => n + (s[field] ?? 0), 0);
export const maxPower = (c, content, field, base = 0) => Math.max(base, ...sheets(c, content).map((s) => s[field] ?? base));
export const firstWith = (c, content, field) => sheets(c, content).find((s) => s[field]);

// Traits one person can't have together ("never with: Frail"); saying it in one of the two is enough.
const opposed = (content, a, b) => Boolean(content.traits[a]?.neverWith?.includes(b) || content.traits[b]?.neverWith?.includes(a));
// The same traits, without any that can't go with one before it in the list.
export const compatible = (content, traits) => traits.reduce((kept, t) => (kept.some((k) => opposed(content, k, t)) ? kept : [...kept, t]), []);
// Gives someone a trait: it takes the place of any that can't go with it. Returns the ones that went.
export function gainTrait(c, content, trait) {
  const gone = c.traits.filter((t) => opposed(content, t, trait));
  c.traits = [...c.traits.filter((t) => t !== trait && !gone.includes(t)), trait];
  return gone;
}

// Mood stays 0..10, and never below a "mood floor" trait (Cheerful).
export function settleMood(c, content) {
  c.mood = Math.max(0, Math.min(10, c.mood), Math.min(10, maxPower(c, content, 'moodFloor')));
}
// What a change of mood comes to for this person: Hollow ("numb: 1") feels every gain and loss 1 less.
export function felt(c, content, delta) {
  return Math.sign(delta) * Math.max(0, Math.abs(delta) - sumPower(c, content, 'numb')) || 0;
}
// Changes someone's mood (0..10) and returns the change they felt. The slow drift back to normal
// (characters.js) doesn't go through here, or a numb person's mood would never settle.
export function changeMood(c, content, delta) {
  const d = felt(c, content, delta);
  c.mood = Math.max(0, Math.min(10, c.mood + d));
  return d;
}
// How much a person eats: 1, or the product of their "eats:" traits (Glutton 2, Light Eater 0.5).
export const appetite = (c, content) => sheets(c, content).reduce((n, s) => n * (s.eats ?? 1), 1);
