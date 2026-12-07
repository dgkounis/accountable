/** A name split around the first part that matches the searched text, ignoring case (D15). */
export interface Highlighted {
  before: string;
  match: string;
  after: string;
}

export function highlight(name: string, text: string): Highlighted {
  const wanted = text.trim().toLowerCase();
  const lower = name.toLowerCase();
  const start = wanted ? lower.indexOf(wanted) : -1;
  // A few letters change length in lower case; then the positions wouldn't line up.
  if (start < 0 || lower.length !== name.length) return { before: name, match: "", after: "" };
  const end = start + wanted.length;
  return { before: name.slice(0, start), match: name.slice(start, end), after: name.slice(end) };
}
