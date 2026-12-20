export type MutationIdentity = { payload: string; key: string };

export function mutationIdentity(
  payload: unknown,
  previous: MutationIdentity | null,
): MutationIdentity {
  const serialized = JSON.stringify(payload);
  if (serialized === undefined) throw new Error('요청을 식별할 수 없습니다.');
  if (previous?.payload === serialized) return previous;
  return { payload: serialized, key: crypto.randomUUID() };
}
