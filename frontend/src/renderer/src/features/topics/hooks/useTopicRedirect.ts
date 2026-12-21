import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useServerStore } from '../../servers/store/serverStore'
import { topicPath } from '../lib/topicRoute'
import { useTopicStore } from '../store/topicStore'

/**
 * Link antigo ou genérico (/servers/x/channels/<id>) com o id de um tópico: vem de
 * favorita, denúncia, encaminhada, notificação. Vai para o endereço do tópico.
 * Devolve `true` enquanto não se sabe o que o id é, para a tela não abrir um chat
 * que vai sumir (e levar junto o pulo até a mensagem).
 */
export function useTopicRedirect(
  serverId: string | undefined,
  channelId: string | undefined
): boolean {
  const navigate = useNavigate()
  const loaded = useServerStore(
    (s) => s.channelsLoadedFor === serverId || s.channels.some((c) => c.server_id === serverId)
  )
  const known = useServerStore((s) => s.channels.some((c) => c.id === channelId))
  /** O id que não é de tópico: segue como sempre foi. */
  const [notTopic, setNotTopic] = useState<string | null>(null)
  const unknown = Boolean(channelId) && loaded && !known && notTopic !== channelId

  useEffect(() => {
    if (!unknown || !channelId) return
    let left = false
    const store = useTopicStore.getState()
    const found = store.byId[channelId]
    void (found ? Promise.resolve(found) : store.load(channelId)).then(
      (topic) => !left && navigate(topicPath(topic), { replace: true }),
      () => !left && setNotTopic(channelId)
    )
    return () => {
      left = true
    }
  }, [unknown, channelId, navigate])

  return unknown || (Boolean(channelId) && !loaded)
}
