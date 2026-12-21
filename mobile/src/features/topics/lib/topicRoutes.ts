/** Uma rota do Expo Router com os parâmetros dela. */
export interface AppRoute {
  pathname: string
  params: Record<string, string>
}

interface TopicTarget {
  id: string
  name?: string
  serverId?: string
  parentId?: string
}

/** A tela do tópico (ou do post): só o id é obrigatório, o resto ela busca. */
export const topicRoute = ({ id, name = '', serverId = '', parentId = '' }: TopicTarget): AppRoute => ({
  pathname: '/topico/[topicId]',
  params: { topicId: id, name, serverId, parentId }
})

/** A tela de um canal: o fórum abre a lista de posts; os outros, o chat. */
export const channelRoute = ({ id, name, serverId, type }: { id: string; name: string; serverId: string; type?: string }): AppRoute => ({
  pathname: type === 'forum' ? '/forum/[channelId]' : '/canal/[channelId]',
  params: { channelId: id, name, serverId }
})
