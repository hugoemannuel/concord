import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { switchNatal } from '../../appearance/lib/applyTheme'
import { useCallSessionStore } from '../../call/store/callSessionStore'

/** Id do anúncio (o mesmo do desktop). Outra edição do tema ganha um id novo. */
export const NATAL_ANNOUNCEMENT_ID = 'tema-natal-2026'

const hero = require('../../../../assets/natal/anuncio.webp') as ImageSourcePropType

/** O tema de Natal chegou ligado (ADR 0101): manter só fecha; desabilitar volta para o tema de antes e reinicia o app. */
export function NatalAnnouncement({ onClose }: AnnouncementContentProps) {
  const inCall = useCallSessionStore((s) => s.phase !== 'idle')
  const disable = (): void => {
    onClose()
    void switchNatal(false)
  }
  return (
    <ModalSheet title="Novidade" onClose={onClose}>
      <Image accessible={false} source={hero} style={styles.hero} resizeMode="cover" />
      <Text accessibilityRole="header" style={styles.title}>
        A Salinha entrou no clima de Natal
      </Text>
      <Text style={styles.body}>Ligamos o tema de Natal para todo mundo: fundo de inverno, neve e pisca-pisca.</Text>
      <Text style={styles.body}>
        O tema que você usava continua guardado. Se desabilitar, o app reinicia e você volta para ele, do jeito que estava. O tema natalino fica até 5 de janeiro e depois sai sozinho.
      </Text>
      <Text style={styles.where}>{inCall ? 'Saia da chamada para trocar o tema: o app precisa reiniciar.' : 'Configurações › Aparência'}</Text>
      <View style={styles.actions}>
        <Button title="Manter tema natalino" onPress={onClose} />
        <Button title="Desabilitar" variant="secondary" disabled={inCall} onPress={disable} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  hero: { width: '100%', height: undefined, aspectRatio: 12 / 5, borderRadius: radius.lg },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  where: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { gap: spacing.sm }
})
