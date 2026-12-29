import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { SelectField } from '../../../../shared/ui/SelectField'
import { ChipGroup, ColorField, SubLabel } from '../../../settings/components/profile/controls'
import { NAME_MAX } from '../../lib/customThemes'
import { PRESET_SEEDS } from '../../lib/presetSeeds'
import { paletteFromColor, STARTERS } from '../../lib/starters'
import { THEMES, type ThemeId } from '../../lib/themes'
import { EditorGroup, type GroupProps } from './EditorGroup'

const PRESETS = THEMES.map((t) => ({ value: t.id, label: t.label }))

/** Nome, pontos de partida prontos e "gerar a partir de uma cor". */
export function StartGroup({ draft, update }: GroupProps) {
  const [base, setBase] = useState(draft.accent)
  const pickStarter = (id: string): void => {
    const starter = STARTERS.find((s) => s.id === id)
    if (starter) update(starter.input, 'start')
  }
  return (
    <EditorGroup title="Nome e ponto de partida">
      <Input label="Nome" value={draft.name} maxLength={NAME_MAX} onChangeText={(name) => update({ name }, 'name')} />
      <SubLabel>Começar de</SubLabel>
      <ChipGroup label="Começar de uma ideia pronta" options={STARTERS} value="" onPick={pickStarter} />
      <SelectField label="Começar de um tema do app" hideLabel placeholder="Ou de um tema do app…" options={PRESETS} value={null} onChange={(id) => update(PRESET_SEEDS[id as ThemeId], 'start')} />
      <SubLabel>Gerar a partir de uma cor</SubLabel>
      <ColorField label="Cor base" value={base} onChange={setBase} />
      <View style={styles.row}>
        <Button title="Gerar escuro" variant="secondary" onPress={() => update(paletteFromColor(base, 'dark'), 'generate')} />
        <Button title="Gerar claro" variant="secondary" onPress={() => update(paletteFromColor(base, 'light'), 'generate')} />
      </View>
    </EditorGroup>
  )
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } })
