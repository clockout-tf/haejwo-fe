/** Local row identity, independent of array offsets and serialized form values. */
export interface ArrayKeys {
  ids: readonly number[];
  nextId: number;
}

export function resizeKeys(state: ArrayKeys, length: number): ArrayKeys {
  if (state.ids.length === length) return state;
  if (state.ids.length > length) return { ...state, ids: state.ids.slice(0, length) };
  const extra = Array.from(
    { length: length - state.ids.length },
    (_, index) => state.nextId + index,
  );
  return { ids: [...state.ids, ...extra], nextId: state.nextId + extra.length };
}

export function removeKey(state: ArrayKeys, index: number): ArrayKeys {
  return { ...state, ids: state.ids.filter((_, position) => position !== index) };
}
