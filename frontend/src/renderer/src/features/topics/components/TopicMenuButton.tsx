import { useState } from 'react'
import ActionMenu from '../../../shared/ui/ActionMenu'
import IconButton from '../../../shared/ui/IconButton'
import { MoreIcon } from '../../../shared/ui/icons'
import { useNow } from '../../../shared/hooks/useNow'
import { useAuthStore } from '../../auth/store/authStore'
import { afterRules } from '../../boasvindas/lib/afterRules'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import type { Topic } from '../api/topics'
import { useTopicFlows } from '../hooks/useTopicFlows'
import { runTopicAction } from '../lib/topicFlows'
import { topicMenuGroups, topicNoun } from '../lib/topicMenu'
import { topicAbilities } from '../lib/topicRules'
import { isArchived } from '../lib/topicState'

/** O "…" do tópico: seguir, renomear, fechar, apagar… cada item só para quem pode. */
function TopicMenuButton({ topic, forum }: { topic: Topic; forum: boolean }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [button, setButton] = useState<HTMLButtonElement | null>(null)
  const meId = useAuthStore((s) => s.user?.id)
  const access = useServerAccess()
  const flows = useTopicFlows()
  const now = useNow()
  const groups = topicMenuGroups({
    topic: { ...topic, archived: isArchived(topic, now) },
    forum,
    abilities: topicAbilities(topic, meId, access.channelPerms(topic.parent_id))
  })
  const label = `Opções do ${topicNoun(forum)}`
  return (
    <>
      <IconButton
        ref={setButton}
        icon={MoreIcon}
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      />
      {open && button && (
        <ActionMenu
          anchor={button}
          label={label}
          groups={groups}
          onAction={(action) => {
            const run = (): void => void runTopicAction(action, topic, flows)
            // Seguir pede só ver o canal: a trava das regras não esconde o item.
            if (action === 'follow') afterRules(topic.server_id, run)
            else run()
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

export default TopicMenuButton
