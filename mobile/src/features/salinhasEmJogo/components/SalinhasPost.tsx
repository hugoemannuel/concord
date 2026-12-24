import { useEffect, useMemo, useState } from 'react'
import { useMessageTextInfo } from '../../chat/components/markdown/messageTextContext'
import { RichMessageText } from '../../chat/components/markdown/RichMessageText'
import type { Message } from '../../chat/api/messages'
import { useMatchActions } from '../hooks/useMatchActions'
import { usePostViewer } from '../hooks/usePostViewer'
import { canCancel } from '../lib/manage'
import { matchIdInMessage, postText } from '../lib/matchLink'
import { postAction } from '../lib/postAction'
import { useSalinhasStore } from '../store/salinhasStore'
import { MatchPostCardView } from './MatchPostCard'
import { TeamsSheet } from './TeamsSheet'

/** O system_kind dos posts das partidas (backend: salinhasemjogo.PostKind). */
export const SALINHAS_POST_KIND = 'salinhas'

function PostCard({ id, channelId }: { id: string; channelId: string }) {
  const match = useSalinhasStore((s) => s.byId[id])
  const loadOne = useSalinhasStore((s) => s.loadOne)
  const actions = useMatchActions()
  const { viewer, serverName } = usePostViewer(channelId)
  const [showTeams, setShowTeams] = useState(false)
  useEffect(() => {
    void loadOne(id)
  }, [id, loadOne])
  if (!match) return null
  return (
    <>
      <MatchPostCardView match={match} action={postAction(match, viewer, serverName)} actions={actions} canRemove={canCancel(match, viewer)} onShowTeams={() => setShowTeams(true)} />
      {showTeams ? <TeamsSheet match={match} me={viewer.userId} actions={actions} onClose={() => setShowTeams(false)} /> : null}
    </>
  )
}

/** O post do Salinha Bot chamando o time (ou convidando o servidor): o texto sem o link e o cartão da partida. */
export function SalinhasPost({ message }: { message: Message }) {
  const text = useMessageTextInfo()
  const id = useMemo(() => matchIdInMessage(message.content), [message.content])
  const shown = useMemo(() => ({ ...message, content: postText(message.content) }), [message])
  return (
    <>
      <RichMessageText message={shown} labels={text?.labels} roleColors={text?.roleColors} />
      {id ? <PostCard id={id} channelId={message.channel_id ?? ''} /> : null}
    </>
  )
}
