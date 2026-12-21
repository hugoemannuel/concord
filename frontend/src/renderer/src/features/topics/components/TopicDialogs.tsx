import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { showToast } from '../../../shared/store/toastStore'
import { EditPostTagsModal } from '../../forum/components/PostTags'
import ConfirmModal from '../../friends/components/ConfirmModal'
import { useServerStore } from '../../servers/store/serverStore'
import { deleteTopic, type Topic } from '../api/topics'
import { topicNoun } from '../lib/topicMenu'
import { channelPath } from '../lib/topicRoute'
import { topicErrorText } from '../lib/topicRules'
import { useTopicDialogStore, type TopicDialog } from '../store/topicDialogStore'
import { useTopicStore } from '../store/topicStore'
import CreateTopicModal from './CreateTopicModal'
import { ArchiveTopicModal, RenameTopicModal } from './EditTopicModal'
import TopicMembersModal from './TopicMembersModal'

function DeleteTopicDialog({
  topic,
  noun,
  onClose
}: {
  topic: Topic
  noun: string
  onClose: () => void
}): React.JSX.Element {
  const navigate = useNavigate()
  const remove = async (): Promise<void> => {
    try {
      // Sai antes: o aviso de apagado que vem pelo WS é para quem ficou nele.
      navigate(channelPath(topic.server_id, topic.parent_id), { replace: true })
      await deleteTopic(topic.id)
      useTopicStore.getState().forget([topic.id])
    } catch (err) {
      showToast.error(topicErrorText(err, `Não foi possível apagar o ${noun}.`))
    }
  }
  return (
    <ConfirmModal
      open
      title={`Apagar ${noun}`}
      confirmLabel={`Apagar ${noun}`}
      onConfirm={remove}
      onClose={onClose}
    >
      <p>
        <b className="text-strong">{topic.name}</b> e todas as mensagens dele serão apagados. Esta
        ação não pode ser desfeita.
      </p>
    </ConfirmModal>
  )
}

type EditDialog = Exclude<TopicDialog, { kind: 'create' }>

function EditDialogs({ dialog, onClose }: { dialog: EditDialog; onClose: () => void }): React.JSX.Element {
  const { topic } = dialog
  const forum = useServerStore((s) => s.channels.find((c) => c.id === topic.parent_id)?.type === 'forum')
  const noun = topicNoun(forum)
  switch (dialog.kind) {
    case 'rename':
      return <RenameTopicModal topic={topic} noun={noun} onClose={onClose} />
    case 'archive':
      return <ArchiveTopicModal topic={topic} onClose={onClose} />
    case 'members':
      return <TopicMembersModal topic={topic} onClose={onClose} />
    case 'delete':
      return <DeleteTopicDialog topic={topic} noun={noun} onClose={onClose} />
    case 'tags':
      return <EditPostTagsModal topic={topic} onClose={onClose} />
  }
}

/** Os diálogos de tópico da tela do servidor; trocar de servidor (ou sair da tela) os fecha. */
function TopicDialogs({ serverId }: { serverId: string }): React.JSX.Element | null {
  const dialog = useTopicDialogStore((s) => s.dialog)
  const close = useTopicDialogStore((s) => s.close)
  useEffect(() => close, [serverId, close])
  if (!dialog) return null
  if (dialog.kind === 'create') {
    return <CreateTopicModal channelId={dialog.channelId} source={dialog.source} onClose={close} />
  }
  return <EditDialogs dialog={dialog} onClose={close} />
}

export default TopicDialogs
