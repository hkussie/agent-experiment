export type Session = {
  actorId: string | null;
};

export async function getSession(): Promise<Session> {
  return { actorId: null };
}
