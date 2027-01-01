import { useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import { useAttachmentDraft } from '../../chat/hooks/useAttachmentDraft'
import { useChannelRoles } from '../../chat/hooks/useChannelRoles'
import { useMentionMenu } from '../../chat/hooks/useMentionMenu'
import { useRoomDraft } from '../../chat/hooks/useRoomDraft'
import type { DraftAttachment } from '../../chat/lib/attachments'
import type { Channel } from '../../servers/api/channels'
import { useServerMentionable } from '../../servers/hooks/useServerMentionable'
import { Perm, has } from '../../servers/lib/permissions'
import { TopicNameField } from '../../topics/components/TopicNameField'
import { topicPath } from '../../topics/lib/topicRoute'
import { useTopicStore } from '../../topics/store/topicStore'
import { createPost, uploadForumAttachment, type ForumSettings } from '../api/forum'
import { canPublish, forumErrorText, keepTags, tagsRefused } from '../lib/forumRules'
import { useForumPostsStore } from '../store/forumPostsStore'
import { useForumSettingsStore } from '../store/forumSettingsStore'
import PostBodyField from './PostBodyField'
import PostTagsField from './PostTagsField'

const sentIds = (drafts: DraftAttachment[]): string[] =>
  drafts.flatMap((draft) => (draft.attachment ? [draft.attachment.id] : []))

/**
 * Criar post: título, mensagem com anexos e etiquetas. O texto fica guardado
 * enquanto o app está aberto: um erro (ou fechar sem querer) não o apaga.
 */
function NewPostModal({
  channel,
  settings,
  perms,
  onClose
}: {
  channel: Channel
  settings: ForumSettings | undefined
  perms: number
  onClose: () => void
}): React.JSX.Element {
  const navigate = useNavigate()
  const [title, setTitle] = useRoomDraft(`forum:${channel.id}:titulo`)
  const textRoom = `forum:${channel.id}:texto`
  const [content, setContent] = useRoomDraft(textRoom)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const mention = useMentionMenu({
    room: textRoom,
    listId: useId(),
    draft: content,
    replaceDraft: setContent,
    inputRef,
    mentionable: useServerMentionable(),
    canMentionEveryone: has(perms, Perm.MENTION_EVERYONE),
    roles: useChannelRoles(channel.server_id)
  })
  const [chosenTags, setChosenTags] = useState<string[]>([])
  // Etiqueta apagada com o formulário aberto cai da escolha: o servidor a recusaria.
  const tagIds = keepTags(settings, chosenTags)
  const files = useAttachmentDraft(channel.id, uploadForumAttachment, 'any')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const attachmentIds = sentIds(files.drafts)
  const uploading = files.drafts.some((draft) => draft.status === 'uploading')
  const ready = canPublish({ title, content, tagIds, attachments: attachmentIds.length, uploading }, settings)

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setSending(true)
    setError(null)
    try {
      const post = await createPost(channel.id, {
        title: title.trim(),
        content: content.trim(),
        attachment_ids: attachmentIds,
        tag_ids: tagIds,
        mention_role_ids: mention.roleIdsFor(content)
      })
      setTitle('')
      setContent('')
      mention.keepPicksIn('')
      useTopicStore.getState().receive({ ...post, joined: true })
      useForumPostsStore.getState().postCreated(channel.id, post)
      onClose()
      navigate(topicPath(post))
    } catch (err) {
      // A lista de etiquetas daqui ficou velha: relê, para dar para escolher de novo.
      if (tagsRefused(err)) void useForumSettingsStore.getState().load(channel.id).catch(() => {})
      setError(forumErrorText(err, 'Não foi possível publicar o post. Seu texto continua aqui.'))
      setSending(false)
    }
  }

  return (
    <Modal open wide title={`Novo post em ${channel.name}`} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4 overflow-y-auto p-0.5">
        <TopicNameField label="Título" placeholder="Resuma o assunto" value={title} onChange={setTitle} />
        <PostBodyField
          inputRef={inputRef}
          value={content}
          mention={mention}
          onChange={setContent}
          drafts={files.drafts}
          addFiles={has(perms, Perm.ATTACH_FILES) ? files.addFiles : undefined}
          replace={files.replace}
          remove={files.remove}
        />
        <PostTagsField settings={settings} value={tagIds} onChange={setChosenTags} />
        {error && (
          <p role="alert" className="text-ds-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={sending} disabled={!ready}>
            {uploading ? 'Enviando arquivos…' : 'Publicar'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default NewPostModal
