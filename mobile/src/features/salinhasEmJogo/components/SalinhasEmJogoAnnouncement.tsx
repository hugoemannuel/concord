import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { SALINHAS_PATH } from '../lib/matches'

/** Duas salinhas ligadas por um VS: só decoração. */
function DuelArt() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.art}>
      <View style={[styles.room, { borderColor: colors.brand }]}>
        <Text style={styles.initial}>S</Text>
      </View>
      <View style={[styles.wire, { backgroundColor: colors.brand }]} />
      <View style={styles.vs}>
        <Text style={styles.vsText}>VS</Text>
      </View>
      <View style={[styles.wire, { backgroundColor: colors.green }]} />
      <View style={[styles.room, { borderColor: colors.green }]}>
        <Text style={styles.initial}>T</Text>
      </View>
    </View>
  )
}

/** Anúncio do Salinhas em Jogo (#829) no celular: folha de baixo. */
export function SalinhasEmJogoAnnouncement({ onClose, onOpen }: AnnouncementContentProps) {
  return (
    <ModalSheet title="Novidade" onClose={onClose}>
      <DuelArt />
      <Text accessibilityRole="header" style={styles.title}>
        Chegou o Salinhas em Jogo
      </Text>
      <Text style={styles.body}>
        Falta gente pro time? Publique as vagas e jogadores de outros servidores completam. Quer medir forças? Lance um desafio e outra salinha aceita. Quem confirma recebe na DM um link para entrar direto na call.
      </Text>
      <View style={styles.highlight}>
        <Text style={styles.highlightText}>
          <Text style={styles.strong}>Já vem ativado em todos os servidores.</Text> Administra um servidor e prefere ficar de fora? É só desativar nas configurações dele. O servidor deixa de publicar e de aparecer para os outros.
        </Text>
        <Text style={styles.path}>Configurações do servidor › Salinhas em Jogo</Text>
      </View>
      <View style={styles.actions}>
        <Button title="Entendi" variant="contrast" onPress={onClose} />
        <Button title="Ver as partidas" variant="secondary" onPress={() => onOpen(SALINHAS_PATH)} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  art: { height: 112, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radius.lg, backgroundColor: colors.bgPrimary },
  room: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 4, backgroundColor: colors.bgSurface },
  initial: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '800' },
  wire: { width: 24, height: 4, borderRadius: 2 },
  vs: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20, borderWidth: 2, borderColor: colors.borderStrong, backgroundColor: colors.bgSurface },
  vsText: { color: colors.textStrong, fontSize: fontSize.xs, fontWeight: '800' },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  highlight: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(252,181,41,0.35)', backgroundColor: 'rgba(252,181,41,0.10)' },
  highlightText: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  strong: { color: colors.textWarning, fontWeight: '700' },
  path: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { gap: spacing.sm }
})
