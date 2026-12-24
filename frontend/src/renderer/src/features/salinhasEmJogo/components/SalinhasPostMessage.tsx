import { memo, useEffect, useMemo, useState } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import type { Message } from '../../chat/api/messages'
import MessageText from '../../chat/components/MessageText'
import { MessageTime } from '../../chat/components/MessageTime'
import { SALINHA_BOT_USER_ID } from '../../music/lib/bots'
import { useMatchActions } from '../hooks/useMatchActions'
import { usePostViewer } from '../hooks/usePostViewer'
import { canCancel } from '../lib/manage'
import { matchIdInMessage, postText } from '../lib/matchLink'
import { postAction } from '../lib/postAction'
import { useSalinhasStore } from '../store/salinhasStore'
import MatchPostCardView from './MatchPostCard'
import TeamsModal from './TeamsModal'

/** O system_kind dos posts das partidas (backend: salinhasemjogo.PostKind). */
export const SALINHAS_POST_KIND = 'salinhas'

function PostCard({ id }: { id: string }): React.JSX.Element | null {
  const match = useSalinhasStore((s) => s.byId[id])
  const loadOne = useSalinhasStore((s) => s.loadOne)
  const actions = useMatchActions()
  const { viewer, serverName } = usePostViewer()
  const [showTeams, setShowTeams] = useState(false)
  useEffect(() => {
    void loadOne(id)
  }, [id, loadOne])
  if (!match) return null
  return (
    <>
      <MatchPostCardView
        match={match}
        action={postAction(match, viewer, serverName)}
        actions={actions}
        canRemove={canCancel(match, viewer)}
        onShowTeams={() => setShowTeams(true)}
      />
      {showTeams && <TeamsModal match={match} me={viewer.userId} actions={actions} onClose={() => setShowTeams(false)} />}
    </>
  )
}

/**
 * O post do Salinha Bot chamando o time (ou convidando o servidor): o texto,
 * com o @all em destaque, e o cartão da partida com "Tô dentro".
 */
function SalinhasPostMessage({ message }: { message: Message }): React.JSX.Element {
  const id = useMemo(() => matchIdInMessage(message.content), [message.content])
  const text = useMemo(() => postText(message.content), [message.content])
  const mentionsAll = Boolean(message.mention_everyone)
  return (
    <div
      id={`msg-${message.id}`}
      className={`mx-2 my-1 flex gap-3 rounded-lg px-3 py-2 ${mentionsAll ? 'border-l-2 border-warning bg-warning/10' : ''}`}
    >
      <Avatar userId={SALINHA_BOT_USER_ID} name="Salinha Bot" size={40} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-ds-chat font-medium text-strong">Salinha Bot</span>
          <span className="rounded bg-brand/20 px-1 py-px text-ds-xxs font-bold uppercase text-link">Bot</span>
          <MessageTime iso={message.created_at} className="text-ds-xs font-medium text-faint" />
        </div>
        <MessageText content={text} everyone={message.mention_everyone ?? null} />
        {id && <PostCard id={id} />}
      </div>
    </div>
  )
}

export default memo(SalinhasPostMessage)
