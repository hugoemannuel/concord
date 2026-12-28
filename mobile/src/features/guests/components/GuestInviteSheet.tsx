import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useGuestInvites } from '../hooks/useGuestInvites'
import { GUEST_COPY } from '../lib/guestCopy'
import { GuestInviteForm } from './GuestInviteForm'
import { GuestInviteList } from './GuestInviteList'
import { GuestLinkReady } from './GuestLinkReady'

/** "Convidar visitante": gerar o link, copiar ou compartilhar e gerenciar os ativos. */
export function GuestInviteSheet({ channelId, onClose }: { channelId: string; onClose: () => void }) {
  const state = useGuestInvites(channelId)
  return (
    <ModalSheet title={GUEST_COPY.modalTitle} onClose={onClose}>
      <Text style={styles.intro}>{GUEST_COPY.modalIntro}</Text>
      {state.link ? <GuestLinkReady link={state.link} onNew={state.clearLink} /> : <GuestInviteForm creating={state.creating} onCreate={state.create} />}
      <GuestInviteList state={state} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({ intro: { color: colors.textSecondary, fontSize: fontSize.sm } })
