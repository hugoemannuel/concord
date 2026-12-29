import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { Touchable } from '../../../../shared/ui/Touchable'
import { ChipsField } from '../../../team/components/kit/Fields'
import { Notice } from '../../../team/components/kit/LoadPane'
import type { AvisoTargetType } from '../../api/avisos'
import { useTargetSearch, type TargetKind, type TargetOption } from '../../hooks/useTargetSearch'
import { avisoTargetSummary, emptyTargetFor, type AvisoTarget } from '../../lib/avisoTarget'

const SCOPES: readonly { value: AvisoTargetType; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'usuario', label: 'Um usuário' },
  { value: 'servidor', label: 'Um servidor' }
]

const SEARCH: Record<TargetKind, { label: string; placeholder: string }> = {
  usuario: { label: 'Buscar usuário', placeholder: 'Nome, @ ou e-mail' },
  servidor: { label: 'Buscar servidor', placeholder: 'Nome do servidor ou @ do dono' }
}

type OnPick = (option: TargetOption) => void

function OptionRow({ option, square, onPick }: { option: TargetOption; square: boolean; onPick: OnPick }) {
  return (
    <Touchable accessibilityLabel={`${option.primary}, ${option.secondary}`} onPress={() => onPick(option)} style={styles.option}>
      <Avatar name={option.primary} uri={option.avatarUrl} size={28} square={square} />
      <View style={styles.texts}>
        <Text style={styles.name}>{option.primary}</Text>
        <Text style={styles.detail}>{option.secondary}</Text>
      </View>
    </Touchable>
  )
}

function Results({ kind, query, onPick }: { kind: TargetKind; query: string; onPick: OnPick }) {
  const { items, loading, failed } = useTargetSearch(kind, query)
  if (loading) return <Notice>Buscando…</Notice>
  if (failed) return <Text style={styles.failed}>Não foi possível buscar agora.</Text>
  if (items.length === 0) return <Notice>Nenhum resultado encontrado.</Notice>
  return (
    <View style={styles.results}>
      {items.map((o) => (
        <OptionRow key={o.id} option={o} square={kind === 'servidor'} onPick={onPick} />
      ))}
    </View>
  )
}

function TargetSearch({ kind, onPick }: { kind: TargetKind; onPick: OnPick }) {
  const [query, setQuery] = useState('')
  return (
    <>
      <Input {...SEARCH[kind]} value={query} autoCapitalize="none" autoCorrect={false} onChangeText={setQuery} />
      <Results kind={kind} query={query} onPick={onPick} />
    </>
  )
}

interface AvisoTargetPickerProps {
  target: AvisoTarget
  onChange: (target: AvisoTarget) => void
}

/** Quem foi escolhido (com "Trocar") ou, sem ninguém ainda, a busca. */
function Chosen({ target, onChange }: AvisoTargetPickerProps) {
  if (target.type === 'todos') return null
  const { type, id, label } = target
  if (!id) return <TargetSearch key={type} kind={type} onPick={(o) => onChange({ type, id: o.id, label: o.label })} />
  return (
    <View style={styles.chosen}>
      <Text style={[styles.name, styles.texts]}>{avisoTargetSummary({ target_type: type, target_label: label })}</Text>
      <Button title="Trocar" variant="secondary" onPress={() => onChange(emptyTargetFor(type))} />
    </View>
  )
}

/** Para quem vai o aviso: todos, um usuário ou um servidor. Trocar de tipo esquece quem estava escolhido. */
export function AvisoTargetPicker({ target, onChange }: AvisoTargetPickerProps) {
  const select = (type: AvisoTargetType): void => {
    if (type !== target.type) onChange(emptyTargetFor(type))
  }
  return (
    <View style={styles.field}>
      <ChipsField legend="Enviar para" options={SCOPES} selected={[target.type]} onToggle={select} />
      <Chosen target={target} onChange={onChange} />
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.md },
  results: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  option: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: spacing.md, paddingRight: spacing.xs, paddingVertical: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs },
  failed: { color: colors.textDanger, fontSize: fontSize.sm }
})
