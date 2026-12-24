import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { IconButton } from '../../../../shared/ui/IconButton'
import { SelectField } from '../../../../shared/ui/SelectField'

interface RowControlsProps {
  /** "a regra 2", para o rótulo de cada botão. */
  name: string
  index: number
  total: number
  onMove: (by: -1 | 1) => void
  onRemove: () => void
}

/** Subir, descer e apagar: os controles de cada regra e de cada pergunta. */
export function RowControls({ name, index, total, onMove, onRemove }: RowControlsProps) {
  return (
    <View style={styles.controls}>
      {index > 0 ? <IconButton icon="chevron-up" label={`Subir ${name}`} onPress={() => onMove(-1)} /> : null}
      {index < total - 1 ? <IconButton icon="chevron-down" label={`Descer ${name}`} onPress={() => onMove(1)} /> : null}
      <IconButton icon="trash-outline" label={`Apagar ${name}`} danger onPress={onRemove} />
    </View>
  )
}

/** Adicionar mais um, com quantos já há e quantos cabem. */
export function AddRow({ title, count, max, onAdd }: { title: string; count: number; max: number; onAdd: () => void }) {
  return (
    <View style={styles.add}>
      <Button title={title} variant="secondary" disabled={count >= max} onPress={onAdd} />
      <Text style={styles.muted}>
        {count} de {max}
      </Text>
    </View>
  )
}

export interface ChipItem {
  id: string
  name: string
  /** Por que este item não vale mais (fica em vermelho, com o motivo embaixo). */
  problem?: string
}

interface ChipSelectProps {
  label: string
  placeholder: string
  chosen: ChipItem[]
  options: ChipItem[]
  max: number
  onAdd: (id: string) => void
  onRemove: (id: string) => void
}

/** Os escolhidos em pílulas e uma lista para pôr mais (cargos e canais). */
export function ChipSelect({ label, placeholder, chosen, options, max, onAdd, onRemove }: ChipSelectProps) {
  const left = options.filter((o) => !chosen.some((c) => c.id === o.id))
  return (
    <View style={styles.select}>
      {chosen.length > 0 ? (
        <View accessibilityLabel={label} style={styles.chips}>
          {chosen.map((c) => (
            <View key={c.id} style={[styles.chip, c.problem ? styles.chipProblem : null]}>
              <Text numberOfLines={1} style={[styles.chipText, c.problem ? styles.problem : null]}>
                {c.name}
              </Text>
              <IconButton icon="close" label={`Tirar ${c.name}`} onPress={() => onRemove(c.id)} />
            </View>
          ))}
        </View>
      ) : null}
      {chosen.map((c) =>
        c.problem ? (
          <Text key={c.id} style={styles.problem}>
            {c.name}: {c.problem}
          </Text>
        ) : null
      )}
      {chosen.length < max && left.length > 0 ? <SelectField hideLabel label={label} placeholder={placeholder} value={null} options={left.map((o) => ({ value: o.id, label: o.name }))} onChange={onAdd} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  controls: { flexDirection: 'row' },
  add: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  muted: { color: colors.textMuted, fontSize: fontSize.xs },
  select: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderNormal },
  chipProblem: { borderColor: colors.red },
  chipText: { flexShrink: 1, color: colors.textNormal, fontSize: fontSize.sm },
  problem: { color: colors.textDanger, fontSize: fontSize.xs }
})
