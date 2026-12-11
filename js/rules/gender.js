// Gender: which name list a person's name comes from, and the pronouns events use ({crew:he}).
export const GENDERS = ['man', 'woman', 'nonbinary'];
// For now people are born men or women, half and half. Nonbinary and neutral names are kept for later (aliens?).
const WEIGHTS = { man: 0.5, woman: 0.5, nonbinary: 0 };

export const PRONOUNS = {
  man: { he: 'he', him: 'him', his: 'his', is: 'is', was: 'was', has: 'has' },
  woman: { he: 'she', him: 'her', his: 'her', is: 'is', was: 'was', has: 'has' },
  nonbinary: { he: 'they', him: 'them', his: 'their', is: 'are', was: 'were', has: 'have' },
};
export const PRONOUN_FORMS = Object.keys(PRONOUNS.man);
export const PRONOUN_LABEL = { man: 'he/him', woman: 'she/her', nonbinary: 'they/them' };

export function rollGender(random) {
  let r = random.next();
  for (const g of GENDERS) { if ((r -= WEIGHTS[g]) < 0) return g; }
  return 'nonbinary';
}

// A first name from the person's own list: men.txt, women.txt, or neutral.txt for nonbinary people.
export function pickName(random, names, gender) {
  const list = (k) => names?.[k] ?? [];
  let pool = list(gender === 'man' ? 'men' : gender === 'woman' ? 'women' : 'neutral');
  if (!pool.length) pool = list('people');
  return pool.length ? random.pick(pool) : 'Nobody';
}

// For saves from before genders existed: guess from the name lists; any other name gets
// a man or a woman, always the same one for the same name.
export function genderFromName(names, fullName) {
  const firstName = fullName.split(' ')[0];
  if ((names?.women ?? []).includes(firstName)) return 'woman';
  if ((names?.men ?? []).includes(firstName)) return 'man';
  const sum = [...firstName].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return sum % 2 ? 'man' : 'woman';
}

// "he" → she/he/they for this person; "He" keeps the capital.
export function pronoun(gender, form) {
  const word = (PRONOUNS[gender] ?? PRONOUNS.nonbinary)[form.toLowerCase()];
  if (!word) return null;
  return form[0] === form[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word;
}
