// Textos do evento no app (os do desktop estão em eventTime, recurrence e duration).

export function goingText(count: number): string {
  if (count === 0) return 'Ninguém confirmou ainda'
  return count === 1 ? '1 vai' : `${count} vão`
}

/** Tocar na resposta que já está marcada tira a resposta. */
export const nextRsvp = (current: boolean | null, clicked: boolean): boolean | null => (current === clicked ? null : clicked)

export function roomText(voiceChannelId: string | null, roomName: string | null): string {
  if (!voiceChannelId) return 'A sala abre na hora de começar; só entra quem confirmou presença.'
  return roomName ? `Sala aberta: #${roomName}` : 'Sala aberta'
}
