// What people are called. Everyone goes by their nickname when they have one, otherwise by
// their first name; the full form (Ana "Sparks" Silva) is for the crew sheet and the chronicle.
export const callName = (c) => c?.nickname || (c?.name ?? '').split(' ')[0];

export function fullName(c) {
  if (!c?.nickname) return c?.name ?? '';
  const [first, ...rest] = c.name.split(' ');
  return [first, `"${c.nickname}"`, ...rest].join(' ');
}
