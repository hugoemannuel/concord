import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { useServerStore } from '../../servers/store/serverStore'
import { Perm, has } from '../../servers/lib/permissions'
import GuestInviteButton from './GuestInviteButton'

/** O botão "Convidar visitante" na call, só para quem tem a permissão no canal. */
function GuestInviteEntry({ channelId }: { channelId: string }): React.JSX.Element | null {
  const access = useServerAccess()
  // Canal 18+ não aceita visitante (o servidor recusa o convite).
  const adult = useServerStore((s) => s.channels.some((c) => c.id === channelId && c.age_restricted))
  if (adult || !has(access.channelPerms(channelId), Perm.INVITE_GUESTS)) return null
  return <GuestInviteButton channelId={channelId} />
}

export default GuestInviteEntry
