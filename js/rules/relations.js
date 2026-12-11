// Relations between two characters go from -10 (hatred) to +10 (devotion), always symmetric.
export function relationOf(state, a, b) {
  return state.characters[a]?.relations[b] ?? 0;
}

export function adjustRelation(state, a, b, delta) {
  if (a === b) return;
  const ca = state.characters[a], cb = state.characters[b];
  if (!ca || !cb) return;
  const v = Math.max(-10, Math.min(10, relationOf(state, a, b) + delta));
  ca.relations[b] = v;
  cb.relations[a] = v;
}

// Someone with a trait marked "loyal: yes" never steals, deserts or abandons the family.
export function isLoyal(content, character) {
  return !!character && character.traits.some((t) => content?.traits?.[t]?.loyal);
}

// Parent and child, or siblings (sharing a parent).
export function areRelatives(a, b) {
  if (!a || !b) return false;
  const pa = a.parents ?? [], pb = b.parents ?? [];
  return pa.includes(b.id) || pb.includes(a.id) || pa.some((p) => pb.includes(p));
}

export function setBond(state, a, b, bond) {
  const ca = state.characters[a], cb = state.characters[b];
  if (!ca || !cb || a === b) return;
  ca.bonds[b] = bond;
  cb.bonds[a] = bond;
}
