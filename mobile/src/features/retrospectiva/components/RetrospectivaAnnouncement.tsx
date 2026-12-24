import { Canvas, Group, Path } from '@shopify/react-native-skia'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { useRetrospectivaStore } from '../store/retrospectivaStore'

const NIGHT = '#1b0a4f'
const SHADE = '#0d0430'
const LIGHT = '#ffd56b'
const ART = { width: 280, height: 190 }

/** A luminária da marca acesa, em miniatura (a mesma das telas): só decoração. */
function LampArt({ year }: { year: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.art}>
      <Canvas style={ART}>
        <Path path="M92 72 L188 72 L236 190 L44 190 Z" color={LIGHT} />
        <Group transform={[{ translateX: 86 }, { translateY: 14 }, { scale: 0.54 }]}>
          <Path path="M97 -30 H103 V10 H97 Z M86 14a14 14 0 1 0 28 0a14 14 0 1 0 -28 0 M12 100A88 82 0 0 1 188 100Z" color={SHADE} />
          <Path path="M18 100a82 17 0 1 0 164 0a82 17 0 1 0 -164 0" color={LIGHT} />
        </Group>
      </Canvas>
      <Text style={styles.year}>{year}</Text>
    </View>
  )
}

/** Anúncio da Retrospectiva, uma vez por aparelho, quando ela abre (ADR 0092 e 0125). */
export function RetrospectivaAnnouncement({ onClose }: AnnouncementContentProps) {
  const year = useRetrospectivaStore((s) => s.year)
  const watch = (): void => {
    // Primeiro abrir: com ela a caminho, o anúncio seguinte espera.
    void useRetrospectivaStore.getState().show()
    onClose()
  }
  return (
    <ModalSheet title="A sua retrospectiva está pronta" onClose={onClose}>
      <LampArt year={year} />
      <Text style={styles.body}>
        Suas conversas, suas calls, sua hora preferida e o título que você ganhou este ano. Só você vê, e no fim dá para levar um cartão com os seus números.
      </Text>
      <Text style={styles.note}>Ela fica no seu perfil até 15 de janeiro.</Text>
      <View style={styles.actions}>
        <Button title="Ver a minha" variant="contrast" onPress={watch} />
        <Button title="Depois" variant="secondary" onPress={onClose} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  art: { alignItems: 'center', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: NIGHT },
  year: { position: 'absolute', bottom: 22, color: NIGHT, fontSize: 52, fontWeight: '900', letterSpacing: -1 },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  note: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { gap: spacing.sm }
})
