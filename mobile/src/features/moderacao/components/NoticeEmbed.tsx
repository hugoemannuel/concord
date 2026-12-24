import { memo, useMemo } from 'react'
import { isSystemBot } from '../../music/lib/bots'
import { noticeIdInMessage } from '../lib/noticeLink'
import { NoticeCard } from './NoticeCard'

/** O link do aviso na DM do Salinha Bot vira o cartão. Só nas mensagens dele (ninguém imita o aviso). */
function NoticeEmbedBase({ content, authorId }: { content: string; authorId: string }) {
  const id = useMemo(() => (isSystemBot(authorId) ? noticeIdInMessage(content) : null), [authorId, content])
  return id ? <NoticeCard id={id} /> : null
}

export const NoticeEmbed = memo(NoticeEmbedBase)
