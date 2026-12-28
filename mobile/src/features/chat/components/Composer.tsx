import { useEffect, useRef, useState, type RefObject } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native'
import { useNetworkStore } from '../../../shared/store/networkStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { useAttachmentDraft } from '../hooks/useAttachmentDraft'
import { canSubmit, draftStatus, type DraftAttachment } from '../lib/attachments'
import { ComposerAttachments } from './ComposerAttachments'
import type { ExtraMessageData } from '../api/messages'
import { sendNotice, type SendOutcome } from '../lib/sendOutcome'
import { CommandMenu } from '../../botMessages/components/CommandMenu'
import { useCommandMenu } from '../../botMessages/hooks/useCommandMenu'
import { IconButton } from '../../../shared/ui/IconButton'
import type { EditOutcome } from '../hooks/useMessageActions'
import { ComposerContextBar, type ComposerContext } from './ComposerContextBar'
import { useComposerText } from '../hooks/useComposerText'
import type { MentionDirectory } from '../lib/mentionDirectory'
import { MentionSuggestions } from './MentionSuggestions'
import { ComposerSheets, type ComposerSheet } from './ComposerSheets'
import { VoiceRecordSlot } from './VoiceRecordSlot'
import { useScheduleDraft } from '../../agenda/hooks/useScheduleDraft'
import { useVoiceSend } from '../hooks/useVoiceSend'
import { useViewOnceDraft } from '../../viewOnce/hooks/useViewOnceDraft'
import { ChatXpPulse } from '../../levels/components/ChatXpPulse'
import type { CreatePollInput } from '../api/messages'

interface ComposerProps {
  /** Texto do campo (e rótulo para leitor de tela), ex.: "Mensagem para #geral". */
  label: string
  /** Sala dos anexos: `channel:<id>` ou `conversation:<id>`. */
  room: string
  onSend: (text: string, extra?: ExtraMessageData) => Promise<SendOutcome>
  /** Servidor do canal (as figurinhas são do servidor); ausente na DM. */
  serverId?: string | null
  /** Aviso do 403 (sem permissão); sem ele, vale o aviso genérico de falha. */
  forbiddenNotice?: string
  /** Respondendo a alguém ou editando: a barra em cima do campo. */
  context?: ComposerContext | null
  onCancelContext?: () => void
  /** Editando: o texto da mensagem entra no campo e o botão salva a edição. */
  editing?: { id: string; content: string } | null
  onSubmitEdit?: (text: string) => Promise<EditOutcome>
  /** Quem dá para mencionar com "@" (e se posso @all/@here). Sem isso o "@" não sugere ninguém. */
  mentions?: { directory: MentionDirectory; canMentionEveryone: boolean }
  /** Emojis de outros servidores liberados no seletor (USE_EXTERNAL_EMOJIS no canal). */
  allowExternalEmojis?: boolean
  /** Criar enquete pelo menu "+". */
  onCreatePoll?: (input: CreatePollInput) => Promise<void>
  /** A sala aceita visualização única (DM e grupo sempre; canal só com ela liberada). */
  viewOnceAllowed?: boolean
}

/** Anexos prontos, cargos mencionados e a visualização única, só o que existe (sem extra = mensagem só de texto). */
function sendExtras(attachmentIds: string[], mentionRoleIds: string[], viewOnce = false): ExtraMessageData | undefined {
  if (!attachmentIds.length && !mentionRoleIds.length) return undefined
  return { ...(attachmentIds.length ? { attachmentIds } : {}), ...(mentionRoleIds.length ? { mentionRoleIds } : {}), ...(viewOnce ? { viewOnce } : {}) }
}

/** Estado dos botões: dá para enviar, dá para tocar no Enviar/Salvar e se o microfone fica no lugar do Enviar. */
export function composerButtons(o: { editing: boolean; online: boolean; sending: boolean; text: string; drafts: DraftAttachment[] }) {
  const canSend = o.online && !o.sending && canSubmit(o.text, o.drafts)
  return {
    canSend,
    canPress: o.editing ? o.online && !o.sending : canSend,
    // Nada para mandar: o microfone fica no lugar do Enviar (como no app do Discord e no WhatsApp).
    showMic: !o.editing && !o.text.trim() && o.drafts.length === 0
  }
}

/** Campo de envio do chat: texto, botão Enviar e aviso de falha (o texto volta ao campo). */
export function Composer({ label, room, onSend, serverId, forbiddenNotice, context, onCancelContext, editing, onSubmitEdit, mentions, allowExternalEmojis, onCreatePoll, viewOnceAllowed = false }: ComposerProps) {
  const online = useNetworkStore((s) => s.online)
  const composerText = useComposerText({ room, directory: mentions?.directory, canMentionEveryone: mentions?.canMentionEveryone })
  const { text, replace: setText } = composerText
  const commands = useCommandMenu({ room, text, inServer: Boolean(serverId), off: Boolean(editing), setText })
  const input = useRef<TextInputInstance>(null)
  useEditDraft(editing, setText)
  useFocusOnContext(context, input)
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [sheet, setSheet] = useState<ComposerSheet>(null)
  const { drafts, errors, addFiles, remove, clear } = useAttachmentDraft(room)
  const { canSend, canPress, showMic } = composerButtons({ editing: Boolean(editing), online, sending, text, drafts })
  const voice = useVoiceSend(room, onSend, forbiddenNotice)
  const viewOnce = useViewOnceDraft(room, drafts, viewOnceAllowed)
  const viewOnceControl = viewOnce.allowed ? { on: viewOnce.viewOnce, onToggle: viewOnce.toggle } : null

  const schedule = useScheduleDraft({
    room,
    text,
    hasFiles: drafts.length > 0,
    replyToId: context?.kind === 'reply' ? context.messageId : null,
    roleIdsFor: composerText.roleIdsFor,
    onScheduled: () => {
      composerText.sent()
      onCancelContext?.()
    }
  })

  async function submit(): Promise<void> {
    if (editing && onSubmitEdit) return saveEdit(onSubmitEdit)
    if (!canSend || commands.takeSend(text)) return
    setSending(true)
    setNotice(null)
    const { readyIds } = draftStatus(drafts)
    const outcome = await onSend(text, sendExtras(readyIds, composerText.roleIdsFor(text), viewOnce.viewOnce))
    setSending(false)
    if (outcome === 'ok') {
      composerText.sent()
      clear()
      viewOnce.reset()
    } else setNotice(sendNotice(outcome, forbiddenNotice))
  }

  async function saveEdit(save: (text: string) => Promise<EditOutcome>): Promise<void> {
    if (!online || sending) return
    setSending(true)
    setNotice(null)
    const outcome = await save(text)
    setSending(false)
    if (outcome === 'failed') setNotice('Falha ao editar a mensagem.')
    if (outcome === 'empty') setNotice('A mensagem não pode ficar vazia.')
  }

  /** Depois de escolher no "@": o cursor vai para depois da menção (no próximo quadro, com o texto novo já no campo). */
  function pickMention(caret: number | null): void {
    if (caret === null) return
    requestAnimationFrame(() => input.current?.setSelection?.(caret, caret))
  }

  /** GIF e figurinha vão na hora, como no desktop; o texto digitado fica no campo. */
  async function sendExtra(extra: ExtraMessageData): Promise<void> {
    if (!online || sending) return
    setSending(true)
    setNotice(null)
    const outcome = await onSend('', extra)
    setSending(false)
    setNotice(sendNotice(outcome, forbiddenNotice))
  }

  const field = (
    <TextInput
      ref={input}
      accessibilityLabel={label}
      placeholder={label}
      placeholderTextColor={colors.textFaint}
      value={text}
      onChangeText={(typed) => {
        composerText.change(typed)
        commands.onType(typed)
      }}
      onSelectionChange={(e) => composerText.select(e.nativeEvent.selection.end)}
      multiline
      style={styles.input}
    />
  )

  return (
    <View style={styles.container}>
      <ChatXpPulse room={room} />
      {[notice, ...errors].filter(Boolean).map((e) => (
        <Text key={e} accessibilityRole="alert" style={styles.notice}>
          {e}
        </Text>
      ))}
      <CommandMenu items={commands.items} onPick={commands.pick} />
      <MentionSuggestions items={composerText.suggestions} onPick={(item) => pickMention(composerText.pick(item))} />
      {context && onCancelContext ? <ComposerContextBar context={context} onCancel={onCancelContext} /> : null}
      <ComposerAttachments drafts={drafts} onRemove={remove} viewOnce={viewOnceControl} />
      <View style={styles.row}>
        {editing ? null : <IconButton icon="add-circle-outline" label="Anexar arquivo" onPress={() => setSheet('attach')} />}
        <IconButton icon="happy-outline" label="Emojis, GIFs e figurinhas" onPress={() => setSheet('picker')} />
        <VoiceRecordSlot showMic={showMic} disabled={!online || voice.sendingVoice} onRecorded={(file) => void voice.sendVoice(file).then(setNotice)}>
          {field}
        </VoiceRecordSlot>
        {showMic ? null : <SendButton editing={Boolean(editing)} disabled={!canPress} onPress={() => void submit()} />}
      </View>
      <ComposerSheets
        sheet={sheet}
        setSheet={setSheet}
        serverId={serverId}
        allowExternalEmojis={allowExternalEmojis}
        onPicked={addFiles}
        onCreatePoll={onCreatePoll}
        schedule={schedule}
        onEmoji={(emoji) => setText((t) => t + emoji)}
        onSendExtra={(extra) => void sendExtra(extra)}
      />
    </View>
  )
}

/** Enviar (ou Salvar, editando). */
function SendButton({ editing, disabled, onPress }: { editing: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={editing ? 'Salvar edição' : 'Enviar'}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.send, disabled && styles.sendOff]}
    >
      <Text style={styles.sendText}>{editing ? 'Salvar' : 'Enviar'}</Text>
    </Pressable>
  )
}

/** Responder ou editar já abre o teclado no campo (só quando muda a mensagem, não a cada render). */
function useFocusOnContext(context: ComposerContext | null | undefined, input: RefObject<TextInputInstance | null>): void {
  const focusKey = context ? `${context.kind}:${context.messageId}` : null
  useEffect(() => {
    if (focusKey) input.current?.focus()
  }, [focusKey, input])
}

/**
 * Editando: guarda o rascunho, põe o texto da mensagem no campo e devolve o rascunho quando a edição acaba
 * (salva ou cancelada).
 */
function useEditDraft(editing: { id: string; content: string } | null | undefined, setText: (update: (t: string) => string) => void): void {
  const draft = useRef<string | null>(null)
  const editingId = editing?.id ?? null
  const content = editing?.content ?? ''
  useEffect(() => {
    if (!editingId) return
    setText((current) => {
      draft.current ??= current
      return content
    })
    return () => {
      const saved = draft.current ?? ''
      draft.current = null
      setText(() => saved)
    }
  }, [editingId, content, setText])
}

const styles = StyleSheet.create({
  container: { padding: spacing.sm, gap: spacing.xs, backgroundColor: colors.bgPrimary },
  notice: { color: colors.textDanger, fontSize: fontSize.sm, paddingHorizontal: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: { flex: 1, maxHeight: 120, minHeight: MIN_TOUCH, borderRadius: radius.lg, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  send: { minHeight: MIN_TOUCH, borderRadius: radius.lg, backgroundColor: colors.brand, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center' },
  sendOff: { opacity: 0.4 },
  sendText: { color: colors.white, fontWeight: '700', fontSize: fontSize.md }
})
