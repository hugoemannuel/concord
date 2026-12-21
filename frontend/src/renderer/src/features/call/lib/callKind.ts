// Os três tipos de chamada por duas perguntas, para ninguém comparar com 'dm' ou 'channel'
// e esquecer o grupo.

/** Canal de voz e grupo: entra e sai gente e a chamada segue. Na DM, o outro sair encerra. */
export function isRoomCall(type: string | null): boolean {
  return type === 'channel' || type === 'group'
}

/** DM e grupo: sem servidor (valem os apelidos de amigos, não os do servidor). */
export function isDirectCall(type: string | null): boolean {
  return type === 'dm' || type === 'group'
}
