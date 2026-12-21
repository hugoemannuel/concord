import { useState } from 'react'
import { useAttachmentDraft } from '../../chat/hooks/useAttachmentDraft'
import { useComposerText } from '../../chat/hooks/useComposerText'
import { useMentionDirectory } from '../../chat/hooks/useMentionDirectory'
import { draftStatus } from '../../chat/lib/attachments'
import { has, Perm } from '../../servers/lib/permissions'
import { useRoomAccess } from '../../topics/hooks/useRoomAccess'
import { topicErrorMessage } from '../../topics/lib/topicTexts'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { createPost, type Post } from '../api/forum'
import { postProblem, toggleTag } from '../lib/postForm'
import { useForumSettings } from './useForumSettings'

interface PostFormInput {
  channelId: string
  serverId: string | undefined
  onCreated: (post: Post) => void
}

/** O rascunho do post novo: título, mensagem com menções, anexos (sobem para o fórum) e etiquetas. */
export function usePostForm({ channelId, serverId, onCreated }: PostFormInput) {
  const { settings } = useForumSettings(channelId)
  const { perms } = useRoomAccess(serverId, channelId)
  const directory = useMentionDirectory(serverId, undefined)
  // O post ainda não existe: ninguém vê o "digitando".
  const composer = useComposerText({ room: null, directory, canMentionEveryone: perms !== null && has(perms, Perm.MENTION_EVERYONE) })
  const attachments = useAttachmentDraft(`forum:${channelId}`)
  const [title, setTitle] = useState('')
  const [tagIds, setTagIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const submit = async (): Promise<void> => {
    const { readyIds, uploading, failed } = draftStatus(attachments.drafts)
    const problem = postProblem({ title, content: composer.text, tagIds, attachments: readyIds.length, uploading, failed }, settings)
    setError(problem)
    if (problem) return
    setSending(true)
    try {
      const post = await createPost(channelId, {
        title: title.trim(),
        content: composer.text.trim(),
        attachment_ids: readyIds,
        // Uma etiqueta apagada no desktop enquanto se escrevia não vai junto.
        tag_ids: tagIds.filter((id) => settings?.tags.some((t) => t.id === id)),
        mention_role_ids: composer.roleIdsFor(composer.text)
      })
      useTopicsStore.getState().put({ ...post, joined: true })
      onCreated(post)
    } catch (err) {
      setError(topicErrorMessage(err, 'Não foi possível publicar. Tente de novo.'))
      setSending(false)
    }
  }

  return {
    settings,
    composer,
    attachments,
    title,
    setTitle,
    tagIds,
    toggleTag: (id: string) => setTagIds((current) => toggleTag(current, id)),
    // Sem as permissões ainda, mostra: o servidor é quem decide.
    canAttach: perms === null || has(perms, Perm.ATTACH_FILES),
    error,
    sending,
    submit
  }
}
