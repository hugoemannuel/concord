import { useEffect, useState } from 'react'
import type { Topic } from '../../topics/api/topics'
import { TopicChangeModal } from '../../topics/components/EditTopicModal'
import { forumErrorText, needsTag, tagsOf } from '../lib/forumRules'
import { useForumSettingsStore } from '../store/forumSettingsStore'
import PostTagsField from './PostTagsField'
import { TagChip } from './TagChip'

/** As etiquetas do post, embaixo do cabeçalho dele (nada, se não tem nenhuma). */
export function PostTagsBar({ topic }: { topic: Topic }): React.JSX.Element | null {
  const settings = useForumSettingsStore((s) => s.byForum[topic.parent_id])
  // Post aberto por link: a tela do fórum ainda não carregou os ajustes.
  const missing = settings === undefined
  useEffect(() => {
    if (missing) void useForumSettingsStore.getState().load(topic.parent_id).catch(() => {})
  }, [missing, topic.parent_id])
  const tags = tagsOf(settings, topic.tag_ids)
  if (tags.length === 0) return null
  return (
    <div className="flex shrink-0 flex-wrap gap-1 border-b border-subtle px-4 py-2">
      {tags.map((tag) => (
        <TagChip key={tag.id} tag={tag} />
      ))}
    </div>
  )
}

export function EditPostTagsModal({
  topic,
  onClose
}: {
  topic: Topic
  onClose: () => void
}): React.JSX.Element {
  const settings = useForumSettingsStore((s) => s.byForum[topic.parent_id])
  // Etiqueta apagada do fórum não volta para o servidor.
  const [ids, setIds] = useState(() => tagsOf(settings, topic.tag_ids).map((tag) => tag.id))
  return (
    <TopicChangeModal
      title="Editar etiquetas"
      topic={topic}
      change={{ tag_ids: ids }}
      disabled={needsTag(settings) && ids.length === 0}
      errorText={forumErrorText}
      onClose={onClose}
    >
      {settings && settings.tags.length === 0 ? (
        <p className="text-ds-sm text-muted">Este fórum ainda não tem etiquetas.</p>
      ) : (
        <PostTagsField settings={settings} value={ids} onChange={setIds} />
      )}
    </TopicChangeModal>
  )
}
