import { useEffect, useRef, useState } from 'react'
import { useAttachmentDraft } from '../../chat/hooks/useAttachmentDraft'
import { useComposerText } from '../../chat/hooks/useComposerText'
import { useMentionDirectory } from '../../chat/hooks/useMentionDirectory'
import { draftStatus } from '../../chat/lib/attachments'
import { has, Perm } from '../../servers/lib/permissions'
import { useRoomAccess } from '../../topics/hooks/useRoomAccess'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { createPost, type Post } from '../api/forum'
import { forumErrorMessage, tagsRefused } from '../lib/forumErrors'
import { keepTags } from '../lib/forumTags'
import { postProblem, toggleTag } from '../lib/postForm'
import { postDraftOf, usePostDraftStore } from '../store/postDraftStore'
import { useForumSettings } from './useForumSettings'

interface PostFormInput {
  channelId: string
  serverId: string | undefined
  onCreated: (post: Post) => void
}

/** O rascunho do post novo: título, mensagem com menções, anexos (sobem para o fórum) e etiquetas. */
export function usePostForm({ channelId, serverId, onCreated }: PostFormInput) {
  const { settings, reload } = useForumSettings(channelId)
  const { perms } = useRoomAccess(serverId, channelId)
  const directory = useMentionDirectory(serverId, undefined)
  // O post ainda não existe: ninguém vê o "digitando".
  const composer = useComposerText({ room: null, directory, canMentionEveryone: perms !== null && has(perms, Perm.MENTION_EVERYONE) })
  const attachments = useAttachmentDraft(`forum:${channelId}`)
  const [title, setTitle] = useState(() => postDraftOf(channelId).title)
  const [chosenTags, setChosenTags] = useState<string[]>([])
  // Etiqueta apagada com o formulário aberto cai da escolha: o servidor a recusaria.
  const tagIds = keepTags(settings, chosenTags)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  // O texto guardado entra no campo ao abrir; daí em diante, cada mudança é guardada.
  const { text, replace } = composer
  const restored = useRef(false)
  useEffect(() => {
    if (restored.current) usePostDraftStore.getState().keep(channelId, { title, content: text })
    else replace(postDraftOf(channelId).content)
    restored.current = true
  }, [channelId, title, text, replace])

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
        tag_ids: tagIds,
        mention_role_ids: composer.roleIdsFor(composer.text)
      })
      useTopicsStore.getState().put({ ...post, joined: true })
      usePostDraftStore.getState().clear(channelId)
      onCreated(post)
    } catch (err) {
      // A lista de etiquetas daqui ficou velha: relê, para dar para escolher de novo.
      if (tagsRefused(err)) reload()
      setError(forumErrorMessage(err, 'Não foi possível publicar o post. Seu texto continua aqui.'))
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
    toggleTag: (id: string) => setChosenTags(toggleTag(tagIds, id)),
    // Sem as permissões ainda, mostra: o servidor é quem decide.
    canAttach: perms === null || has(perms, Perm.ATTACH_FILES),
    error,
    sending,
    submit
  }
}
