import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import Modal from '../../../shared/ui/Modal'
import { PaperclipIcon, SmileyIcon } from '../../../shared/ui/icons'
import ComposerAttachments from '../../chat/components/ComposerAttachments'
import EmotePickerPopover from '../../chat/components/EmotePickerPopover'
import { useAttachmentDraft } from '../../chat/hooks/useAttachmentDraft'
import { useFileDropZone } from '../../chat/hooks/useFileDropZone'
import { useRoomDraft } from '../../chat/hooks/useRoomDraft'
import type { DraftAttachment } from '../../chat/lib/attachments'
import type { Channel } from '../../servers/api/channels'
import { Perm, has } from '../../servers/lib/permissions'
import { TopicNameField } from '../../topics/components/TopicNameField'
import { topicPath } from '../../topics/lib/topicRoute'
import { useTopicStore } from '../../topics/store/topicStore'
import { createPost, uploadForumAttachment, type ForumSettings } from '../api/forum'
import { canPublish, forumErrorText } from '../lib/forumRules'
import { useForumPostsStore } from '../store/forumPostsStore'
import PostTagsField from './PostTagsField'

const sentIds = (drafts: DraftAttachment[]): string[] =>
  drafts.flatMap((draft) => (draft.attachment ? [draft.attachment.id] : []))

/** Texto do post com anexar e emoji. Soltar ou colar arquivo também anexa. */
function PostBodyField({
  value,
  onChange,
  drafts,
  addFiles,
  remove
}: {
  value: string
  onChange: (next: string | ((prev: string) => string)) => void
  drafts: DraftAttachment[]
  /** Ausente: a pessoa não pode anexar aqui. */
  addFiles?: (files: File[]) => void
  remove: (localId: string) => void
}): React.JSX.Element {
  const fileRef = useRef<HTMLInputElement>(null)
  const [emojiButton, setEmojiButton] = useState<HTMLButtonElement | null>(null)
  const [picking, setPicking] = useState(false)
  const drop = useFileDropZone((files) => addFiles?.(files), addFiles ? drafts.length : null)
  return (
    <div {...drop.zoneProps}>
      <label htmlFor="post-body" className="mb-1 block text-ds-sm font-medium text-muted">
        Mensagem
      </label>
      <textarea
        id="post-body"
        value={value}
        rows={6}
        placeholder="Conte os detalhes…"
        onChange={(e) => onChange(e.target.value)}
        onPaste={drop.onPaste}
        className={`focus-ring max-h-[40dvh] min-h-32 w-full resize-y rounded-md border bg-input px-3 py-2 text-ds-md text-strong placeholder:text-faint ${
          drop.dragging ? 'border-brand' : 'border-subtle'
        }`}
      />
      <div className="mb-1 flex items-center">
        {addFiles && (
          <IconButton icon={PaperclipIcon} label="Anexar arquivo" onClick={() => fileRef.current?.click()} />
        )}
        <IconButton
          ref={setEmojiButton}
          icon={SmileyIcon}
          label="Inserir emoji"
          aria-expanded={picking}
          onClick={() => setPicking((v) => !v)}
        />
      </div>
      <input
        ref={fileRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          addFiles?.(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      <ComposerAttachments drafts={drafts} onRemove={remove} />
      {picking && emojiButton && (
        <EmotePickerPopover
          anchor={emojiButton}
          customs={false}
          onSelect={(emoji) => onChange((text) => text + emoji)}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  )
}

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
  const [content, setContent] = useRoomDraft(`forum:${channel.id}:texto`)
  const [tagIds, setTagIds] = useState<string[]>([])
  const files = useAttachmentDraft(channel.id, uploadForumAttachment, 'any')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const attachmentIds = sentIds(files.drafts)
  const uploading = files.drafts.some((draft) => draft.status === 'uploading')
  const ready = canPublish({ title, content, tagIds, attachments: attachmentIds.length, uploading }, settings)

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!ready || sending) return
    setSending(true)
    setError(null)
    try {
      const post = await createPost(channel.id, {
        title: title.trim(),
        content: content.trim(),
        attachment_ids: attachmentIds,
        tag_ids: tagIds
      })
      setTitle('')
      setContent('')
      useTopicStore.getState().receive({ ...post, joined: true })
      useForumPostsStore.getState().postCreated(channel.id, post)
      onClose()
      navigate(topicPath(post))
    } catch (err) {
      setError(forumErrorText(err, 'Não foi possível publicar o post. Seu texto continua aqui.'))
      setSending(false)
    }
  }

  return (
    <Modal open wide title={`Novo post em ${channel.name}`} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4 overflow-y-auto p-0.5">
        <TopicNameField label="Título" placeholder="Resuma o assunto" value={title} onChange={setTitle} />
        <PostBodyField
          value={content}
          onChange={setContent}
          drafts={files.drafts}
          addFiles={has(perms, Perm.ATTACH_FILES) ? files.addFiles : undefined}
          remove={files.remove}
        />
        <PostTagsField settings={settings} value={tagIds} onChange={setTagIds} />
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
