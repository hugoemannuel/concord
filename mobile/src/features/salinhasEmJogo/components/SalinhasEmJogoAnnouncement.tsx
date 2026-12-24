import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { usePublishMatchStore } from '../store/publishMatchStore'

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

/** Os 4 passos de como usar (os textos do desktop, com o toque no lugar do clique). */
const STEPS: { title: string; text: string; tone: string }[] = [
  { title: 'Publique pelo menu do servidor', text: 'Toque no nome do servidor e em Publicar partida. Escolha desafiar outro servidor ou abrir vagas.', tone: colors.textPositive },
  { title: 'O time confirma no canal', text: 'O Salinha Bot marca @all no canal. Quem vai jogar toca em Tô dentro e aparece nos times.', tone: colors.textPositive },
  { title: 'O outro servidor aceita', text: 'O desafio chega no servidor deles. Quem gerencia aceita e o time de lá confirma do mesmo jeito.', tone: colors.textLink },
  { title: 'Na hora, entre na call', text: 'Dez minutos antes chega o aviso. Quem é de fora entra como visitante, só na call da partida.', tone: colors.textWarning }
]

/** Id do anúncio (o mesmo do desktop). */
export const SALINHAS_ANNOUNCEMENT_ID = 'salinhas-em-jogo-v2'

/** Anúncio do Salinhas em Jogo (#829) no celular: folha de baixo. */
export function SalinhasEmJogoAnnouncement({ onClose }: AnnouncementContentProps) {
  const publish = (): void => {
    onClose()
    usePublishMatchStore.getState().open()
  }
  return (
    <ModalSheet title="Novidade" onClose={onClose}>
      <DuelArt />
      <Text accessibilityRole="header" style={styles.title}>
        Salinhas em Jogo: jogue contra outros servidores
      </Text>
      <Text style={styles.body}>
        Desafie outro servidor ou complete o time com gente de fora. Tudo acontece no seu servidor, e quem vem de fora entra só na call da partida.
      </Text>
      {STEPS.map((step, i) => (
        <View key={step.title} style={styles.step}>
          <View style={[styles.number, { borderColor: step.tone }]}>
            <Text style={[styles.numberText, { color: step.tone }]}>{i + 1}</Text>
          </View>
          <View style={styles.stepTexts}>
            <Text style={styles.stepTitle}>{step.title}</Text>
            <Text style={styles.body}>{step.text}</Text>
          </View>
        </View>
      ))}
      <View style={styles.highlight}>
        <Text style={styles.highlightText}>Seu servidor já participa. Quem gerencia o servidor pode desligar em Configurações do servidor, Salinhas em Jogo.</Text>
      </View>
      <View style={styles.actions}>
        <Button title="Publicar minha primeira partida" variant="contrast" onPress={publish} />
        <Button title="Agora não" variant="secondary" onPress={onClose} />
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
  step: { flexDirection: 'row', gap: spacing.md },
  number: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 2 },
  numberText: { fontSize: fontSize.sm, fontWeight: '700' },
  stepTexts: { flex: 1, gap: 2 },
  stepTitle: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  highlight: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(252,181,41,0.35)', backgroundColor: 'rgba(252,181,41,0.10)' },
  highlightText: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  actions: { gap: spacing.sm }
})
