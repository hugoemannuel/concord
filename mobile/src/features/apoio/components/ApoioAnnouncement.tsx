import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { daysLeft } from '../lib/apoio'
import { useApoioStore } from '../store/apoioStore'
import { ClosesIn, CoracaoHero } from './CoracaoHero'

const POINTS = [
  'Pix na hora, a partir de R$ 2',
  'Ninguém vê quanto você deu, só a posição no top 10',
  'Quer apoiar sem aparecer? Desligue "Aparecer nos ranks" em Privacidade'
]

function Corner({ endsAt }: { endsAt: string | null }) {
  return (
    <>
      <View style={styles.news}>
        <Text style={styles.newsText}>Novidade</Text>
      </View>
      {endsAt && daysLeft(endsAt, new Date()) > 0 ? <ClosesIn endsAt={endsAt} /> : null}
    </>
  )
}

/** Anúncio da campanha de apoio e da badge numerada, uma vez por aparelho (ADR 0092). */
export function ApoioAnnouncement({ onClose }: AnnouncementContentProps) {
  const endsAt = useApoioStore((s) => s.view?.ends_at ?? null)
  const support = (): void => {
    // Primeiro abrir: com a janela do apoio na tela, o anúncio seguinte espera.
    useApoioStore.getState().show()
    onClose()
  }
  return (
    <ModalSheet title="Um coração que nunca mais vai existir" onClose={onClose}>
      <CoracaoHero label="Mítica · edição única · do 1º ao 10º" corner={<Corner endsAt={endsAt} />} />
      <Text style={styles.body}>
        A Salinha é feita por pouca gente, no tempo livre, sem anúncio e sem vender seus dados. Quem paga a conta do servidor até hoje somos nós. Agora você pode segurar essa com a gente.
      </Text>
      <Text style={styles.highlight}>
        <Text style={styles.strong}>Os 10 que mais apoiarem até o fim da campanha ganham a badge Coração da Salinha com o número da posição em que terminaram.</Text> Ela fica no perfil para sempre e não volta: quando a campanha fechar, ninguém mais consegue.
      </Text>
      <View style={styles.points}>
        {POINTS.map((p) => (
          <View key={p} style={styles.point}>
            <Ionicons name="checkmark" size={18} color={colors.textPositive} />
            <Text style={styles.pointText}>{p}</Text>
          </View>
        ))}
      </View>
      <View style={styles.actions}>
        <Button title="Quero apoiar" variant="support" onPress={support} />
        <Button title="Agora não" variant="secondary" onPress={onClose} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  news: { borderRadius: radius.lg, backgroundColor: colors.brand, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  newsText: { color: colors.white, fontSize: fontSize.xs, fontWeight: '600' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  highlight: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(240,178,50,0.35)', backgroundColor: 'rgba(240,178,50,0.10)', color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  strong: { color: colors.textWarning, fontWeight: '700' },
  points: { gap: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.sm },
  pointText: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  actions: { gap: spacing.sm }
})
