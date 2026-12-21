import { useRef, type Dispatch, type SetStateAction } from 'react'
import type { Message } from '../api/messages'
import type { DraftAttachment } from '../lib/attachments'
import type { ChatPermissions } from '../lib/chatPermissions'
import { composerPlaceholder } from '../lib/chatPaneView'
import type { UserSuggestionInput } from '../lib/mentions'
import type { ReplyState } from '../lib/sendFailure'
import { useComposerSend } from '../hooks/useComposerSend'
import { useFilePickerShortcut } from '../hooks/useFilePickerShortcut'
import { useComposerSuggestions } from '../hooks/useComposerSuggestions'
import { useChannelRoles } from '../hooks/useChannelRoles'
import { useRoomDraft } from '../hooks/useRoomDraft'
import { useRoomState } from '../hooks/useRoomState'
import { useSendMedia } from '../hooks/useSendMedia'
import { useSlowmode } from '../hooks/useSlowmode'
import { useTypingSender } from '../hooks/useTypingSender'
import ComposerAttachments from './ComposerAttachments'
import ComposerInput from './composer/ComposerInput'
import SlowmodeBar from './composer/SlowmodeBar'
import MentionSuggestionList from './MentionSuggestionList'
import ScheduleButton from '../../agenda/components/ScheduleButton'
import SlashSuggestions from '../../music/components/SlashSuggestions'
import DisappearingBanner from '../../disappearing/components/DisappearingBanner'
import { useViewOnceDraft } from '../../viewOnce/hooks/useViewOnceDraft'
import { useRoomDisappearing } from '../../disappearing/hooks/useDisappearing'
import { viewOnceAllowedIn } from '../../viewOnce/lib/viewOnce'
import { useServerStore } from '../../servers/store/serverStore'
import { channelIdOf } from '../lib/chatPaneView'
import { useChannelRoom } from '../../topics/store/topicStore'
import {
  AttachButton,
  ComposerGate,
  MediaPicker,
  MediaPickerButton,
  PollButton,
  ReplyBar,
  SubmitButton,
  VoiceButton
} from './ComposerParts'

export interface ChatComposerProps {
  room: string
  serverId?: string
  placeholder: string
  mentionable: UserSuggestionInput[]
  canMentionEveryone: boolean
  /** Troca o campo por este aviso (ex.: DM bloqueada, sem SEND_MESSAGES). */
  disabledReason?: string
  permissions: ChatPermissions
  isChannel: boolean
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  roomRef: { current: string }
  /** A lista volta a acompanhar o fim (envio de mensagem, figurinha, GIF). */
  followBottom: () => void
  replyingTo: Message | null
  replyAuthor: string
  setReplyState: Dispatch<SetStateAction<ReplyState | null>>
  /** Anexos do rascunho (ficam no ChatPane: soltar arquivo na lista também anexa). */
  drafts: DraftAttachment[]
  addFiles: (files: File[]) => void
  removeAttachment: (localId: string) => void
  onPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void
  /** ↑ no campo vazio: abre a última mensagem minha na edição (false se não há). */
  onEditLast: () => boolean
  onOpenPoll: () => void
}

/**
 * Campo de mensagem do chat: texto (rascunho por sala), menções, anexos,
 * mídia, enquete e áudio. Fica fora da lista: digitar só redesenha o campo.
 */
function ChatComposer(p: ChatComposerProps): React.JSX.Element {
  const { room, inputRef, permissions, replyingTo, setReplyState } = p
  const [draft, setDraft] = useRoomDraft(room)
  const typing = useTypingSender(room)
  const [mediaPickerOpen, setMediaPickerOpen] = useRoomState(room, false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // Num tópico, os ajustes são os do canal pai.
  const channelRoom = useChannelRoom(room)
  const channel = useServerStore((s) => s.channels.find((c) => c.id === channelIdOf(channelRoom)))
  const viewOnce = useViewOnceDraft(room, p.drafts, viewOnceAllowedIn(room, channel))
  const slowmode = useSlowmode(room, permissions.bypassSlowmode)
  const roles = useChannelRoles(p.serverId)
  const disappearing = useRoomDisappearing(channelRoom)
  useFilePickerShortcut(fileInputRef, permissions.canAttach, room)
  const { mention, slash, active, onInput } = useComposerSuggestions({
    room,
    draft,
    setDraft,
    onDraftChange: typing.onDraftChange,
    inputRef,
    mentionable: p.mentionable,
    canMentionEveryone: p.canMentionEveryone,
    roles,
    isChannel: p.isChannel,
    canSendTTS: permissions.canSendTTS
  })
  const send = useComposerSend({
    ...p,
    draft,
    setDraft,
    slowmode,
    mentionRoleIds: (text) => mention.roleIdsFor(text),
    onDelivered: () => mention.keepPicksIn(inputRef.current?.value ?? ''),
    viewOnce: { on: viewOnce.viewOnce, reset: viewOnce.reset },
    onSent: () => {
      typing.onSent()
      mention.reset()
    }
  })
  const { handleSendSticker, handleSendGif } = useSendMedia({
    room,
    draft,
    setDraft,
    replyingTo,
    setReplyState,
    followBottom: p.followBottom,
    slowmode
  })

  return (
    <>
      <MentionSuggestionList
        listId={mention.listId}
        suggestions={mention.suggestions}
        highlight={mention.highlight}
        onPick={mention.pick}
        onHighlight={mention.setHighlight}
      />
      <ComposerAttachments
        drafts={p.drafts}
        onRemove={p.removeAttachment}
        viewOnce={viewOnce.allowed ? { on: viewOnce.viewOnce, toggle: viewOnce.toggle } : undefined}
      />
      <ReplyBar
        replyingTo={replyingTo}
        authorName={p.replyAuthor}
        onCancel={() => setReplyState(null)}
      />
      <ComposerGate disabledReason={p.disabledReason} serverId={p.serverId}>
        <SlowmodeBar text={slowmode.text} />
        <DisappearingBanner seconds={disappearing} />
        <div className="relative">
          <MediaPicker
            open={mediaPickerOpen}
            serverId={p.serverId}
            onSelectEmoji={(emoji) => {
              setDraft((d) => d + emoji)
              inputRef.current?.focus()
            }}
            onSelectGif={handleSendGif}
            onSelectSticker={handleSendSticker}
            onClose={() => setMediaPickerOpen(false)}
          />
          <form
            onSubmit={send.handleSubmit}
            className="relative flex items-end gap-2 rounded-xl border border-subtle bg-input px-3 py-2 backdrop-blur-xl focus-within:border-violet-500/40 max-md:gap-0.5 max-md:px-1 max-md:py-1"
          >
            <SlashSuggestions
              listId={slash.listId}
              items={slash.items}
              highlight={slash.highlight}
              onPick={slash.pick}
              onHighlight={slash.setHighlight}
            />
            <AttachButton
              show={permissions.canAttach}
              onClick={() => fileInputRef.current?.click()}
            />
            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                p.addFiles(Array.from(e.target.files ?? []))
                e.target.value = ''
              }}
            />
            {/* Celular: com texto no campo, a vaga da enquete fica para o "Enviar depois". */}
            <span className={draft.trim() ? 'contents max-md:hidden' : 'contents'}>
              <PollButton onClick={p.onOpenPoll} />
            </span>
            <ComposerInput
              inputRef={inputRef}
              value={draft}
              placeholder={composerPlaceholder(replyingTo !== null, p.replyAuthor, p.placeholder)}
              menu={active}
              replying={replyingTo !== null}
              onChange={(text, caret) => {
                setDraft(text)
                typing.onDraftChange(text)
                onInput(text, caret)
              }}
              onPaste={p.onPaste}
              onBlur={mention.close}
              onEditLast={p.onEditLast}
              onCancelReply={() => setReplyState(null)}
            />
            <MediaPickerButton onClick={() => setMediaPickerOpen((v) => !v)} />
            <VoiceButton
              show={permissions.canAttach}
              room={room}
              disabled={send.sendingVoice || slowmode.blocked}
              onRecorded={send.handleRecorded}
            />
            <ScheduleButton
              text={draft}
              hasFiles={p.drafts.length > 0}
              getDraft={() => ({
                room,
                text: draft,
                hasFiles: p.drafts.length > 0,
                replyToId: replyingTo?.id ?? null,
                mentionRoleIds: mention.roleIdsFor(draft)
              })}
              onScheduled={() => {
                typing.onSent()
                mention.reset()
                setDraft('')
                setReplyState(null)
              }}
            />
            <SubmitButton
              sending={send.sending}
              submittable={send.submittable}
              uploading={send.uploading}
            />
          </form>
        </div>
      </ComposerGate>
    </>
  )
}

export default ChatComposer
