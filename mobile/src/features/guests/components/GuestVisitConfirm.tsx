import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import type { GuestPreview } from '../api/guestInvites'
import { useGuestVisitJoin, type VisitDestination } from '../hooks/useGuestVisitJoin'
import { GUEST_COPY } from '../lib/guestCopy'
import { GuestCard, GuestText } from './GuestCard'

interface GuestVisitConfirmProps {
  token: string
  preview: GuestPreview
  onJoined: (to: VisitDestination) => void
  onClose: () => void
}

/** Quem tem conta abriu um link de visitante: confirma antes de entrar na call. */
export function GuestVisitConfirm({ token, preview, onJoined, onClose }: GuestVisitConfirmProps) {
  const visit = useGuestVisitJoin(token, onJoined)
  return (
    <GuestCard title={GUEST_COPY.confirmTitle(preview.channel_name, preview.server_name)}>
      <View style={styles.icon}>
        <Avatar name={preview.server_name} size={64} square />
      </View>
      <GuestText>{GUEST_COPY.confirmBody(preview.inviter_name)}</GuestText>
      <GuestText>{GUEST_COPY.landingPerms(preview.can_speak, preview.can_stream)}</GuestText>
      {visit.error ? <Banner message={visit.error} /> : null}
      <Button title={visit.joining ? GUEST_COPY.joining : GUEST_COPY.join} onPress={() => void visit.join()} disabled={visit.joining} />
      <Button title={GUEST_COPY.notNow} variant="secondary" onPress={onClose} disabled={visit.joining} />
    </GuestCard>
  )
}

const styles = StyleSheet.create({ icon: { alignItems: 'center', marginVertical: spacing.sm } })
