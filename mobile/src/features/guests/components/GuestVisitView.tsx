import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { CallNotice } from '../../call/components/CallNotice'
import { isInCall, useCallSessionStore } from '../../call/store/callSessionStore'
import type { GuestPass } from '../api/guestInvites'
import { enterGuestCall } from '../lib/enterGuestCall'
import { GUEST_COPY } from '../lib/guestCopy'
import { timeLeftLabel } from '../lib/guestTime'
import { GuestCallHeader } from './GuestCallHeader'
import { GuestStage, type GuestMedia } from './GuestStage'

/** Fora da call (saiu ou ainda não entrou): volta por aqui enquanto o acesso vale. */
function VisitLobby({ visit }: { visit: GuestPass }) {
  const now = useNow(30_000)
  const [joining, setJoining] = useState(false)
  const join = (): void => {
    setJoining(true)
    void enterGuestCall(visit).finally(() => setJoining(false))
  }
  return (
    <ScrollView contentContainerStyle={styles.lobby}>
      <Avatar name={visit.server_name} uri={visit.server_icon_url} size={64} square />
      <Text accessibilityRole="header" style={styles.title}>
        {GUEST_COPY.lobbyTitle(visit.server_name)}
      </Text>
      <Text style={styles.text}>{GUEST_COPY.lobbyBody(visit.channel_name)}</Text>
      <Text style={styles.muted}>{GUEST_COPY.timeLeft(timeLeftLabel(visit.expires_at, now))}</Text>
      <Button title={joining ? GUEST_COPY.joining : GUEST_COPY.join} onPress={join} disabled={joining} />
    </ScrollView>
  )
}

/**
 * A visita de quem tem conta, dentro do app: só a call do canal do convite. Dá
 * para voltar ao resto do app sem cair.
 */
export function GuestVisitView({ visit, media, onBack }: { visit: GuestPass; media: GuestMedia; onBack: () => void }) {
  const connected = useCallSessionStore((s) => isInCall(s) && s.serverId === visit.server_id)
  return (
    <View style={styles.screen}>
      <GuestCallHeader pass={visit} onBack={onBack} />
      <CallNotice onOpenSettings={media.onOpenSettings} />
      {connected ? <GuestStage pass={visit} media={media} /> : <VisitLobby visit={visit} />}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  lobby: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  muted: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' }
})
