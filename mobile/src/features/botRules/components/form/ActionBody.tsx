import type { ComponentType } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import type { RuleAction } from '../../api/rules'
import type { Places } from '../../lib/places'
import type { FieldErrors } from '../../lib/problems'
import type { Variable } from '../../lib/variables'
import { Checklist } from '../fields/Checklist'
import { EmojiField } from '../fields/EmojiField'
import { PlaceSelect } from '../fields/PlaceSelect'
import { TemplateField } from '../fields/TemplateField'
import { MessageEditor } from '../message/MessageEditor'

const MAX_PHRASES = 25

interface BodyProps {
  action: RuleAction
  places: Places | null
  variables: Variable[]
  errors: FieldErrors
  onChange: (patch: Partial<RuleAction>) => void
}

/** As frases do sorteio, uma por campo. */
function Phrases({ action, places, variables, errors, onChange }: BodyProps) {
  const options = action.options ?? []
  return (
    <>
      {options.map((text, i) => (
        <View key={i} style={styles.phrase}>
          <TemplateField label={`Frase ${i + 1}`} multiline={false} value={text} maxLength={2000} variables={variables} serverId={places?.serverId} error={errors[`options[${i}]`]} onChange={(next) => onChange({ options: options.map((o, n) => (n === i ? next : o)) })} />
          {options.length > 1 ? <Button title={`Tirar a frase ${i + 1}`} variant="secondary" onPress={() => onChange({ options: options.filter((_, n) => n !== i) })} /> : null}
        </View>
      ))}
      {options.length < MAX_PHRASES ? <Button title="Pôr outra frase" variant="secondary" onPress={() => onChange({ options: [...options, ''] })} /> : null}
    </>
  )
}

const Message = ({ places, ...props }: BodyProps) => <MessageEditor {...props} serverId={places?.serverId} />

function RoleChoice({ action, places, errors, onChange }: BodyProps) {
  return <PlaceSelect label="Cargo" kind="role" options={places?.roles ?? []} value={action.role_id ?? ''} error={errors.role_id} onChange={(role_id) => onChange({ role_id })} />
}

function ChannelMessage(props: BodyProps) {
  const { action, places, errors, onChange } = props
  return (
    <>
      <PlaceSelect label="Canal" kind="channel" options={places?.channels ?? []} value={action.channel_id ?? ''} error={errors.channel_id} onChange={(channel_id) => onChange({ channel_id })} />
      <Message {...props} />
    </>
  )
}

function OpenTicket(props: BodyProps) {
  const { action, places, onChange } = props
  return (
    <>
      <Checklist legend="Quem atende, além de quem abriu" empty="Sem escolher, atende quem modera o servidor." options={(places?.roles ?? []).map((r) => ({ id: r.id, label: r.name }))} value={action.role_ids ?? []} onChange={(role_ids) => onChange({ role_ids })} />
      <Message {...props} />
    </>
  )
}

const CloseTicket = () => <Text style={styles.note}>O canal do ticket é apagado com as mensagens dele. Não dá para desfazer.</Text>

const Reaction = ({ action, places, errors, onChange }: BodyProps) => <EmojiField label="Emoji" value={action.emoji ?? ''} serverId={places?.serverId} error={errors.emoji} onChange={(emoji) => onChange({ emoji })} />

// Ação nova com campos = uma linha aqui.
const BODIES: Partial<Record<RuleAction['type'], ComponentType<BodyProps>>> = {
  reply: Message,
  dm: Message,
  send_message: ChannelMessage,
  random_reply: Phrases,
  react: Reaction,
  add_role: RoleChoice,
  remove_role: RoleChoice,
  toggle_role: RoleChoice,
  open_ticket: OpenTicket,
  close_ticket: CloseTicket
}

/** Os campos de cada ação (nada, se ela não tem). */
export function ActionBody(props: BodyProps) {
  const Body = BODIES[props.action.type]
  return Body ? <Body {...props} /> : null
}

const styles = StyleSheet.create({
  phrase: { gap: spacing.xs },
  note: { color: colors.textMuted, fontSize: fontSize.sm }
})
