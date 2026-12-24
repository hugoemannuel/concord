import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { SelectField } from '../../../shared/ui/SelectField'
import { ColorField } from '../../settings/components/profile/controls'
import { cleanName, NAME_MAX, type CustomTheme } from '../lib/customThemes'
import { PRESET_SEEDS } from '../lib/presetSeeds'
import { STARTERS } from '../lib/starters'
import { inputTheme } from '../lib/themeColors'
import type { ThemeInput } from '../lib/themeInput'
import { THEMES, type ThemeId } from '../lib/themes'
import { useCustomThemesStore } from '../store/customThemesStore'
import { ThemePreview } from './ThemeCard'

const FIELDS = [
  ['accent', 'Destaque'],
  ['background', 'Fundo'],
  ['sidebar', 'Barra lateral'],
  ['card', 'Cartões'],
  ['text', 'Texto']
] as const

const STARTS = [{ value: '', label: 'Escolher' }, ...THEMES.map((t) => ({ value: t.id as string, label: t.label })), ...STARTERS.map((s) => ({ value: s.id, label: s.label }))]
const startOf = (id: string): ThemeInput | undefined => STARTERS.find((s) => s.id === id)?.input ?? PRESET_SEEDS[id as ThemeId]

interface ThemeEditorSheetProps {
  theme: CustomTheme
  isNew: boolean
  onSaved: (theme: CustomTheme) => void
  onClose: () => void
}

/** Criar ou editar um tema próprio: nome, ponto de partida e cores. O que só o desktop mostra fica guardado como estava. */
export function ThemeEditorSheet({ theme, isNew, onSaved, onClose }: ThemeEditorSheetProps) {
  const [draft, setDraft] = useState(theme)
  const [removing, setRemoving] = useState(false)
  const saving = useCustomThemesStore((s) => s.saving)
  const error = useCustomThemesStore((s) => s.error)
  const preview = useMemo(() => inputTheme(draft), [draft])
  const start = (id: string): void => {
    const input = startOf(id)
    if (input) setDraft((d) => ({ ...input, id: d.id, name: d.name }))
  }
  const save = async (): Promise<void> => {
    const next = { ...draft, name: cleanName(draft.name) }
    if (await useCustomThemesStore.getState().save(next)) onSaved(next)
  }
  if (removing) {
    return (
      <ConfirmSheet
        title={`Apagar "${theme.name}"?`}
        confirmLabel="Apagar tema"
        onClose={() => setRemoving(false)}
        onConfirm={async () => {
          if (await useCustomThemesStore.getState().remove(theme.id)) onClose()
        }}
      >
        O tema some da sua conta em todos os aparelhos.
      </ConfirmSheet>
    )
  }
  return (
    <ModalSheet title={isNew ? 'Criar tema' : 'Editar tema'} onClose={saving ? undefined : onClose}>
      <ThemePreview theme={preview} height={110} />
      <Input label="Nome do tema" value={draft.name} maxLength={NAME_MAX} onChangeText={(name) => setDraft((d) => ({ ...d, name }))} />
      <SelectField label="Começar de" options={STARTS} value="" onChange={start} />
      <View style={styles.fields}>
        {FIELDS.map(([field, label]) => (
          <ColorField key={`${field}-${draft[field]}`} label={label} value={draft[field]} onChange={(color) => setDraft((d) => ({ ...d, [field]: color }))} />
        ))}
      </View>
      <Text style={styles.hint}>As cores são ajustadas para o texto ficar legível. Degradês, efeitos e imagem de fundo se editam e aparecem no computador.</Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Button title="Salvar tema" variant="contrast" loading={saving} onPress={() => void save()} />
      {isNew ? null : <Button title="Apagar tema" variant="danger" disabled={saving} onPress={() => setRemoving(true)} />}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  fields: { gap: spacing.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
