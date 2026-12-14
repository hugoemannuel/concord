import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { COBBLEVERSE_INSTALLER_URL, GAME_SERVERS_ROUTE } from '../lib/gameServers'
import { openInstaller } from '../lib/openInstaller'

/** Anúncio do servidor Cobbleverse. Baixar não fecha: dá para ir aos jogos depois. */
export function CobbleverseAnnouncement({ onClose, onOpen }: AnnouncementContentProps) {
  return (
    <ModalSheet title="Novidade" onClose={onClose}>
      <Text accessibilityRole="header" style={styles.title}>
        Chegou o Cobbleverse da Salinha!
      </Text>
      <Text style={styles.body}>
        Agora também temos um servidor de Minecraft com Pokémon: capture, batalhe, desafie ginásios e enfrente raids com a galera. No Windows, o
        instalador baixa e instala todos os mods sozinho, no Minecraft original ou alternativo.
      </Text>
      <View style={styles.actions}>
        <Button title="Baixar instalador" onPress={() => openInstaller(COBBLEVERSE_INSTALLER_URL)} />
        <Button title="Ver jogos da Salinha" variant="secondary" onPress={() => onOpen(GAME_SERVERS_ROUTE)} />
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
