// Named bands for the relation number (−10..+10), so events can say "friends" instead of "≥ 3".
// Positive bands mean "at least", negative bands "at most"; neutral is exact.
export const BAND_SYMBOL = { devoted: '♥', close: '♥', friends: '☺', neutral: '·', dislikes: '☹', hates: '✖' };

export function bandOf(value) {
  if (value <= -7) return 'hates';
  if (value <= -3) return 'dislikes';
  if (value <= 2) return 'neutral';
  if (value <= 5) return 'friends';
  if (value <= 7) return 'close';
  return 'devoted';
}

export function inBand(value, band) {
  switch (band) {
    case 'hates': return value <= -7;
    case 'dislikes': return value <= -3;
    case 'neutral': return value >= -2 && value <= 2;
    case 'friends': return value >= 3;
    case 'close': return value >= 6;
    case 'devoted': return value >= 8;
    default: return false;
  }
}
