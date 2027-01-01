import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { CommandMenu } from '../../botMessages/components/CommandMenu'
import { ChatXpPulse } from '../../levels/components/ChatXpPulse'
import type { CreatePollInput } from '../api/messages'
import { useComposer } from '../hooks/useComposer'
import type { MentionDirectory } from '../lib/mentionDirectory'
import type { WriteAccess } from '../lib/writeAccess'
import type { RoomSender } from '../store/pendingStore'
import { ComposerField } from './composer/ComposerField'
import { ComposerNotice } from './composer/ComposerNotice'
import { SendButton } from './composer/SendButton'
import { SlowmodeBar } from './composer/SlowmodeBar'
import { TokenSuggestions } from './composer/TokenSuggestions'
import { ComposerAttachments } from './ComposerAttachments'
import { ComposerContextBar, type ComposerContext } from './ComposerContextBar'
import { ComposerSheets } from './ComposerSheets'
import { MentionSuggestions } from './MentionSuggestions'
import { VoiceRecordSlot } from './VoiceRecordSlot'

export interface ComposerProps {
  /** Texto do campo (e rótulo para leitor de tela), ex.: "Mensagem para #geral". */
  label: string
  /** Sala dos anexos: `channel:<id>` ou `conversation:<id>`. */
  room: string
  onSend: RoomSender
  /** Servidor do canal; ausente na DM. */
  serverId?: string | null
  /** Aviso do 403 (sem permissão); sem ele, vale o aviso genérico de falha. */
  forbiddenNotice?: string
  /** Respondendo a alguém ou editando: a barra em cima do campo. */
  context?: ComposerContext | null
  onCancelContext?: () => void
  /** Editando: o texto da mensagem entra no campo e o botão salva a edição. */
  editing?: { id: string; content: string } | null
  /** Salva a edição; devolve o aviso se não deu. */
  onSubmitEdit?: (text: string) => Promise<string | null>
  /** Quem dá para mencionar com "@" (e se posso @all/@here). Sem isso o "@" não sugere ninguém. */
  mentions?: { directory: MentionDirectory; canMentionEveryone: boolean }
  /** Emojis de outros servidores liberados no seletor (USE_EXTERNAL_EMOJIS no canal). */
  allowExternalEmojis?: boolean
  /** Criar enquete pelo menu "+". */
  onCreatePoll?: (input: CreatePollInput) => Promise<void>
  /** A sala aceita visualização única (DM e grupo sempre; canal só com ela liberada). */
  viewOnceAllowed?: boolean
  /** O que dá para escrever aqui (permissão, bloqueio, modo lento). Sem isso, tudo. */
  access?: WriteAccess
}

/** O que o campo mostra vazio: respondendo, para quem. */
const placeholderOf = ({ context, label }: Pick<ComposerProps, 'context' | 'label'>): string => (context?.kind === 'reply' ? `Responder a @${context.authorName}…` : label)

/** Campo de envio do chat. Sem poder escrever, o aviso fica no lugar dele (editar a própria mensagem continua valendo). */
export function Composer(props: ComposerProps) {
  const reason = props.access?.disabledReason
  return reason && !props.editing ? <ComposerNotice text={reason} /> : <ComposerForm {...props} />
}

function Notices({ texts }: { texts: (string | null)[] }) {
  return texts.filter(Boolean).map((text) => (
    <Text key={text} accessibilityRole="alert" style={styles.notice}>
      {text}
    </Text>
  ))
}

function ComposerForm(props: ComposerProps) {
  const { label, serverId, context, onCancelContext, allowExternalEmojis, onCreatePoll, access } = props
  const c = useComposer(props)
  const { field, input, attachments } = c
  return (
    <View style={styles.container}>
      <ChatXpPulse room={props.room} />
      <Notices texts={[c.notice, ...attachments.errors]} />
      <CommandMenu items={c.commands.items} onPick={c.commands.pick} />
      <MentionSuggestions items={field.suggestions} onPick={(item) => input.moveCaret(field.pick(item))} />
      <TokenSuggestions items={c.tokens} onPick={(item) => input.moveCaret(field.complete(item.value))} />
      {context && onCancelContext ? <ComposerContextBar context={context} onCancel={onCancelContext} /> : null}
      <ComposerAttachments drafts={attachments.drafts} onRemove={attachments.remove} onRetry={attachments.retry} onReplace={attachments.replace} viewOnce={c.viewOnce} />
      <SlowmodeBar text={c.slowmode.text} />
      <View style={styles.row}>
        {/* Outra sala, outra gravação: o que estava gravado aqui não vai parar lá. */}
        <VoiceRecordSlot
          key={props.room}
          showMic={c.buttons.showMic}
          disabled={c.micOff}
          onRecorded={c.sendVoice}
          tools={
            <>
              {c.isEditing ? null : <IconButton icon="add-circle-outline" label="Anexar arquivo" onPress={() => c.setSheet('attach')} />}
              <IconButton icon="happy-outline" label="Emojis, GIFs e figurinhas" onPress={() => c.setSheet('picker')} />
            </>
          }
        >
          <ComposerField inputRef={input.ref} label={label} placeholder={placeholderOf(props)} value={field.text} onChangeText={c.type} onSelect={field.select} />
        </VoiceRecordSlot>
        {c.buttons.showMic ? null : <SendButton editing={c.isEditing} disabled={!c.buttons.canPress} onPress={c.submit} />}
      </View>
      <ComposerSheets
        sheet={c.sheet}
        setSheet={c.setSheet}
        serverId={serverId}
        allowExternalEmojis={allowExternalEmojis}
        canAttach={access?.canAttach ?? true}
        onPicked={attachments.addFiles}
        onCreatePoll={onCreatePoll}
        schedule={c.schedule}
        onEmoji={(emoji) => input.moveCaret(field.insert(emoji))}
        onSendMedia={c.sendMedia}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flexShrink: 1, padding: spacing.sm, gap: spacing.xs, backgroundColor: colors.bgPrimary },
  notice: { color: colors.textDanger, fontSize: fontSize.sm, paddingHorizontal: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs }
})
