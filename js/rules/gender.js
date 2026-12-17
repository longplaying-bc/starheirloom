// Gender: which name list a person's name comes from, and the pronouns events use ({crew:he}).
export const GENDERS = ['man', 'woman', 'nonbinary'];
// For now people are born men or women, half and half; some get neutral names. Nonbinary is kept for later (aliens?).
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

// How often a man or a woman gets a name from neutral.txt instead of their own list.
const NEUTRAL_NAME_CHANCE = 0.25;

// A first name: men.txt or women.txt (sometimes neutral.txt), or neutral.txt for nonbinary people.
export function pickName(random, names, gender) {
  const list = (k) => names?.[k] ?? [];
  let key = gender === 'man' ? 'men' : gender === 'woman' ? 'women' : 'neutral';
  if (key !== 'neutral' && list('neutral').length && random.next() < NEUTRAL_NAME_CHANCE) key = 'neutral';
  let pool = list(key);
  if (!pool.length) pool = list('people');
  return pool.length ? random.pick(pool) : 'Nobody';
}

// A family name from surnames.txt, or none when the list is empty.
export function pickSurname(random, names) {
  const pool = names?.surnames ?? [];
  return pool.length ? random.pick(pool) : '';
}

// How often a stranger (a recruit) already goes by a nickname from nicknames.txt.
export const NICKNAME_CHANCE = 0.25;
export function pickNickname(random, names) {
  const pool = names?.nicknames ?? [];
  return pool.length && random.next() < NICKNAME_CHANCE ? random.pick(pool) : '';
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
