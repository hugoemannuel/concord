import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { ChipGroup } from '../../settings/components/profile/controls'
import type { ServerArt } from '../api/serverProfile'
import { fillMode, startGradient, startSolid } from '../lib/bannerFill'
import { FillControls } from './FillControls'

const MODES = [
  { id: 'solid', label: 'Cor única' },
  { id: 'gradient', label: 'Degradê' }
]

/** Cor própria do banner: uma cor só ou um degradê de 2 a 4 cores. */
export function BannerFillEditor({ value, onChange }: { value: ServerArt; onChange: (art: ServerArt) => void }) {
  const mode = fillMode(value)
  return (
    <View style={styles.editor}>
      <ChipGroup label="Banner: cor própria" options={MODES} value={mode} onPick={(id) => onChange(id === 'solid' ? startSolid(value) : startGradient(value))} />
      {mode === 'palette' ? null : <FillControls label="banner" value={value} onChange={onChange} />}
    </View>
  )
}

const styles = StyleSheet.create({ editor: { gap: spacing.md } })
