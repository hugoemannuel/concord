/** Quem vai ser expulso, banido ou ganhar apelido (o ModerationTarget do desktop). */
export interface ModerationTarget {
  serverId: string
  userId: string
  /** Nome no servidor (apelido, senão o de exibição). */
  name: string
}

export interface NicknameTarget extends ModerationTarget {
  nickname: string | null
  /** O nome que aparece sem apelido (o de exibição). */
  displayName: string
  /** É o próprio apelido. */
  self: boolean
}
