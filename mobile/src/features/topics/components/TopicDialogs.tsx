import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { EditPostTagsSheet } from '../../forum/components/PostTags'
import type { Topic } from '../api/topics'
import type { TopicDialog } from '../lib/topicActions'
import { ArchiveTopicSheet } from './TopicChangeSheet'
import { RenameTopicSheet } from './TopicFormSheet'
import { TopicMembersSheet } from './TopicMembersSheet'

interface TopicDialogsProps {
  dialog: TopicDialog | null
  topic: Topic
  isPost: boolean
  onDelete: () => Promise<void>
  onOpenProfile?: (userId: string) => void
  onClose: () => void
}

/** A folha que a opção do tópico abriu. */
export function TopicDialogs({ dialog, topic, isPost, onDelete, onOpenProfile, onClose }: TopicDialogsProps) {
  switch (dialog) {
    case null:
      return null
    case 'members':
      return <TopicMembersSheet topic={topic} onOpenProfile={onOpenProfile} onClose={onClose} />
    case 'rename':
      return <RenameTopicSheet topic={topic} isPost={isPost} onClose={onClose} />
    case 'archive':
      return <ArchiveTopicSheet topic={topic} onClose={onClose} />
    case 'tags':
      return <EditPostTagsSheet topic={topic} onClose={onClose} />
    case 'delete':
      return (
        <ConfirmSheet title={isPost ? 'Apagar post' : 'Apagar tópico'} confirmLabel="Apagar" onConfirm={onDelete} onClose={onClose}>
          {topic.name} e todas as mensagens dele serão apagados. Esta ação não pode ser desfeita.
        </ConfirmSheet>
      )
  }
}
