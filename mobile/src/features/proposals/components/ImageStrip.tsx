import { Image, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import type { ImageDraft } from '../hooks/useProposalImages'

/** Miniaturas das imagens do formulário, com progresso, erro e botão de remover. */
export function ImageStrip({ drafts, onRemove }: { drafts: ImageDraft[]; onRemove: (key: string) => void }) {
  if (drafts.length === 0) return null
  return (
    <View style={styles.row}>
      {drafts.map((d) => (
        <View key={d.key} style={styles.item}>
          <Image source={{ uri: d.previewUrl }} accessibilityLabel="Imagem da proposta" style={[styles.image, d.error ? styles.dim : null]} resizeMode="cover" />
          {d.id === null && !d.error ? (
            <View style={styles.track}>
              <View style={[styles.bar, { width: `${Math.round(d.progress * 100)}%` }]} />
            </View>
          ) : null}
          {d.error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {d.error}
            </Text>
          ) : null}
          <View style={styles.remove}>
            <IconButton icon="close" label="Remover imagem" onMedia onPress={() => onRemove(d.key)} />
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  item: { width: 112, height: 112, overflow: 'hidden', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput },
  image: { width: '100%', height: '100%' },
  dim: { opacity: 0.3 },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(0,0,0,0.5)' },
  bar: { height: 4, backgroundColor: colors.brand },
  error: { position: 'absolute', left: 4, right: 4, bottom: 4, color: colors.textDanger, fontSize: fontSize.xs, textAlign: 'center' },
  remove: { position: 'absolute', top: 0, right: 0, borderBottomLeftRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.6)' }
})
