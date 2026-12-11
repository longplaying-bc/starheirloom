// Calendar helpers. A month is 4 weeks; a year is 12 months.
export function ageOf(character, date) {
  const end = character.died ?? date;
  let years = end.year - character.born.year;
  if (end.month < character.born.month) years -= 1;
  return years;
}

// Day of the month, 1..28 (4 weeks of 7 days).
export function dayOfMonth(date) {
  return (date.week ?? 0) * 7 + (date.day ?? 0) + 1;
}

export function monthsBetween(a, b) {
  return (b.year - a.year) * 12 + (b.month - a.month);
}

export function addMonths(date, months) {
  const total = date.year * 12 + (date.month - 1) + months;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}
