import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import type { RuleAction, RuleEmbed } from '../../api/rules'
import { errorsUnder, type FieldErrors } from '../../lib/problems'
import type { Variable } from '../../lib/variables'
import { TemplateField } from '../fields/TemplateField'
import { ButtonsBuilder } from './ButtonsBuilder'
import { EditRow } from './EditRow'
import { EmbedBuilder } from './EmbedBuilder'

const MAX_EMBEDS = 10
const NEW_EMBED: RuleEmbed = { title: '', description: '', color: '#5865f2' }

interface MessageEditorProps {
  action: RuleAction
  variables: Variable[]
  serverId?: string
  errors: FieldErrors
  onChange: (patch: Partial<RuleAction>) => void
}

const titleOf = (embed: RuleEmbed, index: number): string => embed.title || embed.description || `Cartão ${index + 1}`

/** Os cartões da mensagem: cada um se edita numa folha. */
function Embeds({ action, variables, serverId, errors, onChange }: MessageEditorProps) {
  const [open, setOpen] = useState<number | null>(null)
  const embeds = action.embeds ?? []
  const put = (at: number, next: RuleEmbed | null): void => onChange({ embeds: embeds.flatMap((e, i) => (i !== at ? [e] : next ? [next] : [])) })
  const errorsOf = (at: number): FieldErrors => errorsUnder(errors, `embeds[${at}]`)
  const add = (): void => {
    onChange({ embeds: [...embeds, NEW_EMBED] })
    setOpen(embeds.length)
  }
  return (
    <>
      {embeds.map((embed, i) => (
        <EditRow key={i} kind="Cartão" title={titleOf(embed, i)} error={Object.values(errorsOf(i))[0]} onPress={() => setOpen(i)} />
      ))}
      {embeds.length < MAX_EMBEDS ? <Button title={embeds.length ? 'Pôr outro cartão' : 'Pôr um cartão colorido'} variant="secondary" onPress={add} /> : null}
      {open !== null && embeds[open] ? (
        <EmbedBuilder
          embed={embeds[open]}
          variables={variables}
          serverId={serverId}
          errors={errorsOf(open)}
          onChange={(next) => put(open, next)}
          onRemove={() => {
            setOpen(null)
            put(open, null)
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  )
}

/** Texto, cartões e botões de uma mensagem do bot. */
export function MessageEditor(props: MessageEditorProps) {
  const { action, variables, serverId, errors, onChange } = props
  return (
    <View style={styles.editor}>
      <TemplateField label="Mensagem" value={action.content ?? ''} maxLength={4000} variables={variables} serverId={serverId} error={errors.content} onChange={(content) => onChange({ content })} />
      <Embeds {...props} />
      <ButtonsBuilder rows={action.components ?? []} serverId={serverId} errors={errorsUnder(errors, 'components')} onChange={(components) => onChange({ components })} />
    </View>
  )
}

const styles = StyleSheet.create({ editor: { gap: spacing.md } })
