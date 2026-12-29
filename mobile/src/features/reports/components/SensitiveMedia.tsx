import { useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'

/** Imagem da prova: a sensível vem borrada, com o botão para mostrar. */
export function SensitiveMedia({ url, label, sensitive }: { url?: string | null; label: string; sensitive: boolean }) {
  const [revealed, setRevealed] = useState(!sensitive)
  const src = mediaSrc(url)
  if (!src) return null
  return (
    <View style={styles.box}>
      <View style={styles.frame}>
        <Image accessibilityLabel={label} source={{ uri: src }} resizeMode="contain" blurRadius={revealed ? 0 : 18} style={styles.image} />
        {revealed ? null : (
          <View style={styles.cover}>
            <Text style={styles.coverText}>Conteúdo sensível ocultado</Text>
            <Button title="Mostrar imagem" variant="secondary" onPress={() => setRevealed(true)} />
          </View>
        )}
      </View>
      {sensitive && revealed ? (
        <View style={styles.end}>
          <Button title="Ocultar imagem" variant="secondary" onPress={() => setRevealed(false)} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgTertiary, padding: spacing.sm },
  frame: { height: 150, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.bgInput, justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  cover: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.md },
  coverText: { color: colors.white, fontSize: fontSize.xs, fontWeight: '600' },
  end: { alignItems: 'flex-end' }
})
