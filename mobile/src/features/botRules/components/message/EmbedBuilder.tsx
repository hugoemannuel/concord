import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { embedColor } from '../../../botMessages/lib/embedView'
import { ColorField } from '../../../settings/components/profile/controls'
import type { RuleEmbed } from '../../api/rules'
import type { FieldErrors } from '../../lib/problems'
import type { Variable } from '../../lib/variables'
import { TemplateField } from '../fields/TemplateField'
import { TextField } from '../fields/TextField'

type EmbedField = NonNullable<RuleEmbed['fields']>[number]

const DEFAULT_COLOR = '#5865f2'
const MAX_FIELDS = 25

/** Campos em duas colunas: nome e valor. */
function FieldList({ fields, errors, onChange }: { fields: EmbedField[]; errors: FieldErrors; onChange: (fields: EmbedField[]) => void }) {
  const put = (at: number, patch: Partial<EmbedField>): void => onChange(fields.map((f, i) => (i === at ? { ...f, ...patch } : f)))
  return (
    <>
      {fields.map((f, i) => (
        <View key={i} style={styles.item}>
          <TextField label={`Campo ${i + 1}`} value={f.name} maxLength={256} placeholder="ex.: Horário" error={errors[`fields[${i}].name`]} onChange={(name) => put(i, { name })} />
          <TextField label={`Valor ${i + 1}`} value={f.value} maxLength={1024} placeholder="ex.: quinta, 20h" error={errors[`fields[${i}].value`]} onChange={(value) => put(i, { value })} />
          <Button title={`Tirar o campo ${i + 1}`} variant="secondary" onPress={() => onChange(fields.filter((_, n) => n !== i))} />
        </View>
      ))}
      {fields.length < MAX_FIELDS ? <Button title="Pôr um campo" variant="secondary" onPress={() => onChange([...fields, { name: '', value: '', inline: true }])} /> : null}
    </>
  )
}

interface PartsProps {
  embed: RuleEmbed
  errors: FieldErrors
  set: (patch: Partial<RuleEmbed>) => void
}

/** Imagem, rodapé e campos: para quem quiser. */
function MoreParts({ embed, errors, set }: PartsProps) {
  return (
    <>
      <TextField
        label="Endereço da imagem"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        value={embed.image?.url ?? ''}
        maxLength={2048}
        placeholder="https://…"
        hint="A Salinha guarda uma cópia: quem lê não carrega nada de fora."
        error={errors['image.url']}
        onChange={(url) => set({ image: url ? { url } : undefined })}
      />
      <TextField label="Rodapé" value={embed.footer?.text ?? ''} maxLength={2048} error={errors['footer.text']} onChange={(text) => set({ footer: text ? { ...embed.footer, text } : undefined })} />
      <FieldList fields={embed.fields ?? []} errors={errors} onChange={(fields) => set({ fields })} />
    </>
  )
}

const hasMore = (e: RuleEmbed): boolean => Boolean(e.image || e.footer || e.fields?.length)
/** Partes que só uma IA põe: ficam como estão. */
const hasOther = (e: RuleEmbed): boolean => Boolean(e.author || e.thumbnail || e.url || e.timestamp)

interface EmbedBuilderProps {
  embed: RuleEmbed
  variables: Variable[]
  serverId?: string
  /** Caminhos a partir do embed: "title", "fields[0].name". */
  errors: FieldErrors
  onChange: (embed: RuleEmbed) => void
  onRemove: () => void
  onClose: () => void
}

/** Um cartão: título, texto, cor e, para quem quiser, imagem, rodapé e campos. */
export function EmbedBuilder({ embed, variables, serverId, errors, onChange, onRemove, onClose }: EmbedBuilderProps) {
  const [more, setMore] = useState(() => hasMore(embed))
  const set = (patch: Partial<RuleEmbed>): void => onChange({ ...embed, ...patch })
  return (
    <ModalSheet title="Cartão colorido" onClose={onClose}>
      <TemplateField label="Título do cartão" multiline={false} value={embed.title ?? ''} maxLength={256} variables={variables} serverId={serverId} error={errors.title} onChange={(title) => set({ title })} />
      <TemplateField label="Texto do cartão" value={embed.description ?? ''} maxLength={4096} variables={variables} serverId={serverId} error={errors.description} onChange={(description) => set({ description })} />
      <ColorField label="Cor do cartão" value={embedColor(embed.color) ?? DEFAULT_COLOR} onChange={(color) => set({ color })} />
      {hasOther(embed) ? <Text style={styles.hint}>Este cartão tem mais partes (autor, miniatura, link ou data), que ficam como estão.</Text> : null}
      {more ? <MoreParts embed={embed} errors={errors} set={set} /> : <Button title="Imagem, rodapé e campos" variant="secondary" onPress={() => setMore(true)} />}
      <Button title="Tirar o cartão" variant="danger" onPress={onRemove} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  item: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
