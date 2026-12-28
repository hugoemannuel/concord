import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ColorField, SubLabel } from '../../../settings/components/profile/controls'
import { flatten } from '../../lib/colorMath'
import type { Palette } from '../../lib/palette'
import { EditorGroup, type GroupProps } from './EditorGroup'
import { FillField } from './FillField'

const FILLS = [
  { field: 'accent', label: 'Destaque' },
  { field: 'background', label: 'Fundo principal' },
  { field: 'sidebar', label: 'Barra lateral' },
  { field: 'card', label: 'Cartões e menus' }
] as const

/** Cor que pode ficar no automático (sai das outras): a amostra mostra a cor em uso. */
function OptionalColor({ label, field, auto, draft, update }: GroupProps & { label: string; field: 'highlight' | 'textMuted' | 'border'; auto: string }) {
  const value = draft[field]
  return (
    <View style={styles.optional}>
      <ColorField label={label} value={value || auto} onChange={(c) => update({ [field]: c }, field)} />
      {value ? <Button title="Voltar ao automático" label={`${label}: voltar ao automático`} variant="secondary" onPress={() => update({ [field]: '' }, field)} /> : <Text style={styles.auto}>Automático</Text>}
    </View>
  )
}

/** Cores: os quatro preenchimentos (sólido ou degradê), o texto e as cores extras. */
export function ColorsGroup({ palette, ...props }: GroupProps & { palette: Palette }) {
  const { draft, update } = props
  const { tokens, opaque } = palette
  return (
    <EditorGroup title="Cores">
      {FILLS.map(({ field, label }) => (
        <FillField key={field} field={field} label={label} {...props} />
      ))}
      <SubLabel>Texto</SubLabel>
      <ColorField label="Texto" value={draft.text} onChange={(text) => update({ text }, 'text')} />
      <OptionalColor label="Texto secundário" field="textMuted" auto={tokens['text-secondary']} {...props} />
      <SubLabel>Detalhes</SubLabel>
      <OptionalColor label="Realce (links e seleção)" field="highlight" auto={tokens['text-link']} {...props} />
      <OptionalColor label="Bordas" field="border" auto={flatten(tokens['border-strong'], opaque?.tokens['bg-primary'] ?? tokens['bg-primary'])} {...props} />
    </EditorGroup>
  )
}

const styles = StyleSheet.create({
  optional: { gap: spacing.xs },
  auto: { color: colors.textMuted, fontSize: fontSize.xs }
})
