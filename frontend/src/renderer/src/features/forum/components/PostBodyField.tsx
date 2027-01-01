import { useRef, useState } from 'react'
import IconButton from '../../../shared/ui/IconButton'
import { PaperclipIcon, SmileyIcon } from '../../../shared/ui/icons'
import { suggestionFieldProps } from '../../../shared/lib/suggestionNav'
import ComposerAttachments from '../../chat/components/ComposerAttachments'
import EmotePickerPopover from '../../chat/components/EmotePickerPopover'
import MentionSuggestionList from '../../chat/components/MentionSuggestionList'
import { useFileDropZone } from '../../chat/hooks/useFileDropZone'
import type { MentionMenu } from '../../chat/hooks/useMentionMenu'
import type { DraftAttachment, ReplaceDraft } from '../../chat/lib/attachments'
import { mentionKeyDown } from '../lib/mentionKeys'

/** Texto do post com menções (@), anexar e emoji. Soltar ou colar arquivo também anexa. */
function PostBodyField({
  inputRef,
  value,
  onChange,
  mention,
  drafts,
  addFiles,
  replace,
  remove
}: {
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  value: string
  onChange: (next: string | ((prev: string) => string)) => void
  mention: MentionMenu
  drafts: DraftAttachment[]
  /** Ausente: a pessoa não pode anexar aqui. */
  addFiles?: (files: File[]) => void
  replace: ReplaceDraft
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
        ref={inputRef}
        id="post-body"
        value={value}
        rows={6}
        placeholder="Conte os detalhes…"
        onChange={(e) => {
          onChange(e.target.value)
          mention.onInput(e.target.value, e.target.selectionStart ?? 0)
        }}
        onKeyDown={(e) => mentionKeyDown(e, mention)}
        onBlur={mention.close}
        onPaste={drop.onPaste}
        {...suggestionFieldProps(mention)}
        className={`focus-ring max-h-[40dvh] min-h-32 w-full resize-y rounded-md border bg-input px-3 py-2 text-ds-md text-strong placeholder:text-faint ${
          drop.dragging ? 'border-brand' : 'border-subtle'
        }`}
      />
      <MentionSuggestionList
        listId={mention.listId}
        suggestions={mention.suggestions}
        highlight={mention.highlight}
        onPick={mention.pick}
        onHighlight={mention.setHighlight}
        className="mt-1"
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
      <ComposerAttachments drafts={drafts} onRemove={remove} onReplace={replace} />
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

export default PostBodyField
