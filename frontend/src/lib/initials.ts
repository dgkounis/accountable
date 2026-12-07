/**
 * The letters on the user menu button (D13): the first letter of the name's first word and of
 * its last word, in capitals. A name of one word, or an email, gives one letter.
 */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = (word: string) => Array.from(word)[0].toUpperCase();
  if (words.length === 0) return "";
  if (words.length === 1 || name.includes("@")) return first(words[0]);
  return first(words[0]) + first(words[words.length - 1]);
}
