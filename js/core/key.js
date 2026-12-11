// Normalizes a content identifier: "Battle Scar" -> "battle_scar", "Café" -> "cafe".
export function key(text) {
  return String(text)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .trim().toLowerCase()
    .replace(/["']/g, '')
    .replace(/\s+/g, '_');
}
