// Who is on which side of a mutiny right now: only the living who are still aboard.
// (Kept apart from mutiny.js so the condition language can use it without an import loop.)
export function activeSides(state) {
  const m = state.mutiny;
  if (!m) return { mutineers: [], loyal: [] };
  const here = (id) => {
    const c = state.characters[id];
    return !!c && !c.died && state.crew.includes(id) && c.whereabouts === 'ship';
  };
  return { mutineers: m.mutineers.filter(here), loyal: m.loyal.filter(here) };
}
