import { useEffect, useState } from 'react'
import { listChannels, type Channel } from '../../servers/api/channels'
import { publishMatch, type MatchView } from '../api/salinhas'
import { defaultDraft, sendDraft, withChannels, type PublishDraft } from '../lib/publishForm'

export interface PublishForm {
  draft: PublishDraft
  set: (next: PublishDraft) => void
  voiceChannels: Channel[]
  /** Onde o Salinha Bot pode chamar o time (canais de texto comuns). */
  textChannels: Channel[]
  error: string | null
  sending: boolean
  submit: () => Promise<MatchView | null>
}

/** Estado do modal de publicar: o rascunho, as calls do servidor e o envio. */
export function usePublishForm(serverId: string): PublishForm {
  const [draft, setDraft] = useState(() => defaultDraft(new Date(), serverId))
  const [voiceChannels, setVoiceChannels] = useState<Channel[]>([])
  const [textChannels, setTextChannels] = useState<Channel[]>([])
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!draft.serverId) return
    let alive = true
    listChannels(draft.serverId)
      .then((list) => {
        if (!alive) return
        setVoiceChannels(list.filter((c) => c.type === 'voice'))
        setTextChannels(list.filter((c) => c.type === 'text' && !c.is_system))
        setDraft((d) => withChannels(d, list))
      })
      .catch(() => {
        if (!alive) return
        setVoiceChannels([])
        setTextChannels([])
      })
    return () => {
      alive = false
    }
  }, [draft.serverId])

  const submit = async (): Promise<MatchView | null> => {
    setSending(true)
    const result = await sendDraft(draft, new Date(), publishMatch)
    setError(result.error)
    setSending(false)
    return result.match
  }

  return { draft, set: setDraft, voiceChannels, textChannels, error, sending, submit }
}
