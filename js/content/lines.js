// Splits a content file into lines with their number and indentation.
// A tab counts as 2 spaces. Lines starting with // are comments and are skipped.
export function toLines(text) {
  return text.replace(/\r\n?/g, '\n').split('\n').map((raw, i) => {
    const expanded = raw.replace(/\t/g, '  ');
    const content = expanded.trim();
    return { number: i + 1, indent: expanded.length - expanded.trimStart().length, content };
  }).filter((l) => !l.content.startsWith('//'));
}
