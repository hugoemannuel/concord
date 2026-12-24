import { memo, useMemo } from 'react'
import { SALINHA_BOT_USER_ID } from '../../music/lib/bots'
import { noticeIdInMessage } from '../lib/noticeLink'
import NoticeCard from './NoticeCard'

/** O link do aviso na DM do Salinha Bot vira o cartão com "Me explicar". Só nas mensagens do bot. */
function NoticeEmbed({ content, authorId }: { content: string; authorId: string }): React.JSX.Element | null {
  const id = useMemo(() => (authorId === SALINHA_BOT_USER_ID ? noticeIdInMessage(content) : null), [authorId, content])
  return id ? <NoticeCard id={id} /> : null
}

export default memo(NoticeEmbed)
