import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { HIDDEN_SERVER_NAME, SERVER_RANKING_ROUTE } from '../lib/serverRanking'

/** Pódio desenhado (2º, 1º, 3º oculto): só decoração. */
function PodiumArt() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.art}>
      <View style={[styles.step, { height: 36 }]}>
        <Text style={styles.stepText}>2</Text>
      </View>
      <View style={styles.center}>
        <Ionicons name="trophy" size={22} color={colors.textWarning} />
        <View style={[styles.step, styles.first]}>
          <Text style={[styles.stepText, { color: colors.textWarning }]}>1</Text>
        </View>
      </View>
      <View style={[styles.step, { height: 28 }]}>
        <Text style={styles.stepText}>3</Text>
      </View>
    </View>
  )
}

/** Anúncio do rank global de servidores (#756) no celular: folha de baixo. */
export function ServerRankingAnnouncement({ onClose, onOpen }: AnnouncementContentProps) {
  return (
    <ModalSheet title="Novidade" onClose={onClose}>
      <PodiumArt />
      <Text accessibilityRole="header" style={styles.title}>
        Chegou o rank global de servidores
      </Text>
      <Text style={styles.body}>
        Agora os servidores da Salinha também têm um placar. A posição vem do nível do servidor, que sobe com a atividade dos membros: mensagens, calls, lives e gente nova.
      </Text>
      <View style={styles.highlight}>
        <Text style={styles.highlightText}>
          <Text style={styles.strong}>Já vem ativado em todos os servidores, com nome e ícone visíveis.</Text> Administra um servidor e prefere esconder? É só desativar nas configurações dele. O servidor continua no rank, mas aparece como{' '}
          <Text style={styles.bold}>{HIDDEN_SERVER_NAME}</Text>.
        </Text>
        <Text style={styles.path}>Configurações do servidor › Rank global</Text>
      </View>
      <View style={styles.actions}>
        <Button title="Entendi" onPress={onClose} />
        <Button title="Ver o rank" variant="secondary" onPress={() => onOpen(SERVER_RANKING_ROUTE)} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  art: { height: 112, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.bgPrimary },
  center: { alignItems: 'center', gap: spacing.xs },
  step: { width: 56, alignItems: 'center', justifyContent: 'center', borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: 'rgba(255,255,255,0.08)' },
  first: { width: 64, height: 56, backgroundColor: 'rgba(255,255,255,0.14)' },
  stepText: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: '800' },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  highlight: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(252,181,41,0.35)', backgroundColor: 'rgba(252,181,41,0.10)' },
  highlightText: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  strong: { color: colors.textWarning, fontWeight: '700' },
  bold: { fontWeight: '700' },
  path: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { gap: spacing.sm }
})
