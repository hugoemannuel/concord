import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'

/** Id do anúncio (o mesmo do desktop). */
export const MCP_ANNOUNCEMENT_ID = 'ia-cria-servidores'

/** Anúncio da IA ligada à conta (ADR 0130): leva a Configurações, IA (MCP). */
export function McpAnnouncement({ onClose, onOpen }: AnnouncementContentProps) {
  return (
    <ModalSheet title="Novidade" onClose={onClose}>
      <Text accessibilityRole="header" style={styles.title}>
        Sua IA agora cria e configura seus servidores
      </Text>
      <Text style={styles.body}>
        Fale para a sua IA, como o Claude ou o ChatGPT, se conectar na Salinha e comece a pedir: criar servidores, canais e cargos, e deixar tudo do seu jeito.
      </Text>
      <View style={styles.actions}>
        <Button title="Ver como conectar" variant="contrast" onPress={() => onOpen('/configuracoes/ia')} />
        <Button title="Agora não" variant="secondary" onPress={onClose} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  actions: { gap: spacing.sm }
})
