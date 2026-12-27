import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { ComputerNote } from '../../bots/components/ComputerNote'

/** Id do anúncio (o mesmo do desktop). */
export const MCP_ANNOUNCEMENT_ID = 'ia-cria-servidores'

/** Anúncio da IA ligada à conta (ADR 0130). No celular só conta a novidade: ligar é pelo computador ou pela web. */
export function McpAnnouncement({ onClose }: AnnouncementContentProps) {
  return (
    <ModalSheet title="Novidade" onClose={onClose}>
      <Text accessibilityRole="header" style={styles.title}>
        Sua IA agora cria e configura seus servidores
      </Text>
      <Text style={styles.body}>
        Fale para a sua IA, como o Claude ou o ChatGPT, se conectar na Salinha e comece a pedir: criar servidores, canais e cargos, e deixar tudo do seu jeito.
      </Text>
      <ComputerNote>Conectar é pelo computador ou pela web, em Configurações, IA (MCP):</ComputerNote>
      <Button title="Entendi" variant="contrast" onPress={onClose} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }
})
