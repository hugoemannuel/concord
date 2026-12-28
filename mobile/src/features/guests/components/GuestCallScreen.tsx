import { useEffect, useState } from 'react'
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { CallNotice } from '../../call/components/CallNotice'
import type { GuestPass } from '../api/guestInvites'
import { leaveGuestSession, useGuestCall } from '../hooks/useGuestCall'
import type { GuestCallPhase } from '../lib/guestCallPhase'
import { GUEST_COPY } from '../lib/guestCopy'
import { GuestCallHeader } from './GuestCallHeader'
import { GuestCard, GuestText } from './GuestCard'
import { GuestStage, type GuestMedia } from './GuestStage'

function LeftCall({ onRejoin }: { onRejoin: () => void }) {
  return (
    <GuestCard title={GUEST_COPY.leftTitle}>
      <GuestText>{GUEST_COPY.leftBody}</GuestText>
      <Button title={GUEST_COPY.rejoin} onPress={onRejoin} />
      <Button title={GUEST_COPY.exit} variant="secondary" onPress={leaveGuestSession} />
    </GuestCard>
  )
}

/** "Sair da call?" do X e do voltar do Android: sair encerra o acesso neste aparelho. */
function LeaveConfirm({ onClose }: { onClose: () => void }) {
  return (
    <ModalSheet title={GUEST_COPY.leaveTitle} onClose={onClose}>
      <GuestText>{GUEST_COPY.leaveBody}</GuestText>
      <Button title={GUEST_COPY.leaveConfirm} variant="danger" onPress={leaveGuestSession} />
      <Button title={GUEST_COPY.stay} variant="secondary" onPress={onClose} />
    </ModalSheet>
  )
}

/** O voltar do Android fecharia o app no meio da call: vira a pergunta do X. */
function useBackAsClose(close: () => void): void {
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      close()
      return true
    })
    return () => listener.remove()
  }, [close])
}

function Body({ phase, rejoin, pass, media }: { phase: GuestCallPhase; rejoin: () => void; pass: GuestPass; media: GuestMedia }) {
  if (phase === 'active') return <GuestStage pass={pass} media={media} />
  if (phase === 'left') return <LeftCall onRejoin={rejoin} />
  return (
    <View style={styles.wait}>
      <ActivityIndicator accessibilityLabel={GUEST_COPY.joining} color={colors.textMuted} size="large" />
    </View>
  )
}

/**
 * A tela do visitante sem conta: só a call do convite (sem lista de canais, chats nem membros fora da call). O X
 * pergunta antes de sair; fora da call, "Sair" vai direto para a tela final.
 */
export function GuestCallScreen({ pass, media }: { pass: GuestPass; media: GuestMedia }) {
  const { phase, rejoin } = useGuestCall(pass)
  const [leaving, setLeaving] = useState(false)
  const [close] = useState(() => () => setLeaving(true))
  useBackAsClose(close)

  return (
    <SafeAreaView style={styles.screen}>
      <GuestCallHeader pass={pass} onClose={phase === 'left' ? leaveGuestSession : close} />
      <CallNotice onOpenSettings={media.onOpenSettings} />
      <Body phase={phase} rejoin={rejoin} pass={pass} media={media} />
      {leaving ? <LeaveConfirm onClose={() => setLeaving(false)} /> : null}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgApp, paddingBottom: spacing.xs },
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center' }
})
