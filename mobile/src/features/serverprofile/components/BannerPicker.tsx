import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, radius, spacing } from '../../../shared/theme/tokens'
import type { ServerArt } from '../api/serverProfile'
import { ART_PRESETS } from '../lib/artPresets'
import { ArtView } from './ArtView'
import { BannerFillEditor } from './BannerFillEditor'
import { ImageButtons } from './ImageButtons'

/** O banner: a paleta de degradês, a cor própria e a imagem (a imagem ganha). */
export function BannerPicker({ serverId, value, onChange }: { serverId: string; value: ServerArt; onChange: (art: ServerArt) => void }) {
  return (
    <View style={styles.picker}>
      <View accessibilityLabel="Banner: degradês" style={styles.grid}>
        {ART_PRESETS.map((preset) => {
          const selected = !value.image && !value.colors?.length && value.preset === preset.id
          return (
            <Pressable key={preset.id} accessibilityRole="button" accessibilityLabel={preset.label} accessibilityState={{ selected }} onPress={() => onChange({ preset: preset.id, image: '' })} style={styles.cell}>
              <ArtView art={{ preset: preset.id, image: '' }} style={[styles.swatch, selected && styles.selected]}>
                {selected ? <Ionicons name="checkmark" size={18} color={colors.white} /> : null}
              </ArtView>
            </Pressable>
          )
        })}
      </View>
      <BannerFillEditor value={value} onChange={onChange} />
      <ImageButtons serverId={serverId} use="banner" hasImage={value.image !== ''} onImage={({ url, animated }) => onChange({ ...value, image: url, animated })} onRemove={() => onChange({ ...value, image: '', animated: undefined })} />
    </View>
  )
}

const styles = StyleSheet.create({
  picker: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  cell: { width: '25%', padding: spacing.xs },
  swatch: { height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  selected: { borderWidth: 2, borderColor: colors.textStrong }
})
