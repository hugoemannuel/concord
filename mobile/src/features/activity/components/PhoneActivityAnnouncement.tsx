import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { AnnouncementContentProps } from '../../announcements/lib/types'
import { usePhoneAccess } from '../hooks/usePhoneAccess'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'

export const PHONE_ACTIVITY_ANNOUNCEMENT_ID = 'atividade-no-celular'

/** Celular em que outra conta já liberou o acesso: esta já aparece, e precisa saber. */
const ALREADY = {
  title: 'Esta conta já mostra o que você joga ou ouve neste celular',
  start: 'O acesso já estava liberado no Android deste celular, então vale também para esta conta. Você pode desligar quando quiser.',
  open: 'Ver e escolher',
  close: 'Entendi'
}

const ASK = {
  title: 'Mostre o que você joga e ouve no celular',
  start: 'Já vem ligado, mas só funciona depois que você liberar o acesso no Android. Se não quiser, é só não liberar.',
  open: 'Ver como liberar',
  close: 'Agora não'
}

/** O convite, uma vez por conta (ADR 0164): o que os outros veem, o que é lido e onde liberar ou desligar. */
export function PhoneActivityAnnouncement({ onClose, onOpen }: AnnouncementContentProps) {
  const access = usePhoneAccess()
  const prefs = usePhoneActivityPrefsStore((s) => s.prefs)
  const showing = Boolean((prefs.games && access?.games) || (prefs.music && access?.music))
  const copy = showing ? ALREADY : ASK
  return (
    <ModalSheet title="Novidade" onClose={onClose}>
      <Text accessibilityRole="header" style={styles.title}>
        {copy.title}
      </Text>
      <Text style={styles.body}>Seus amigos e quem está nos mesmos servidores veem o jogo aberto e a música tocando, com a Salinha aberta ou durante uma chamada. No status Invisível, ninguém vê.</Text>
      <Text style={styles.body}>A Salinha procura só jogos e players de música, e descarta os outros apps no próprio celular. Ela não lê as suas notificações.</Text>
      <Text style={styles.body}>{copy.start}</Text>
      <View style={styles.actions}>
        <Button title={copy.open} variant="contrast" onPress={() => onOpen('/configuracoes/activity')} />
        <Button title={copy.close} variant="secondary" onPress={onClose} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  actions: { gap: spacing.sm }
})
