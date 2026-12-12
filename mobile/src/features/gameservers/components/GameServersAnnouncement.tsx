import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { GAME_SERVERS_ROUTE } from '../lib/gameServers'
import { SuggestionBox } from './SuggestionBox'

/** Anúncio dos servidores de jogos: conta a novidade e já pede a sugestão do próximo jogo. */
export function GameServersAnnouncement({ onClose, onOpen }: AnnouncementContentProps) {
  return (
    <ModalSheet title="Novidade" onClose={onClose}>
      <Text accessibilityRole="header" style={styles.title}>
        A Salinha agora tem servidores de jogos
      </Text>
      <Text style={styles.body}>Já dá para jogar Minecraft e Terraria nos servidores da Salinha. E é só o começo: vamos colocar mais jogos.</Text>
      <SuggestionBox />
      <View style={styles.actions}>
        <Button title="Ver servidores" variant="secondary" onPress={() => onOpen(GAME_SERVERS_ROUTE)} />
        <Button title="Fechar" variant="secondary" onPress={onClose} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  actions: { gap: spacing.sm }
})
