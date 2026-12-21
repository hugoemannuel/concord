import SectionHeader from '../../../shared/ui/SectionHeader'
import { appInviteLink } from '../../servers/lib/appInviteLink'
import { useSavedInviteName } from '../hooks/useInviteName'
import LinkField from './LinkField'

/** O link próprio no modal de convidar; sem ele, nada aparece. */
export default function ServerNameLink({ serverId }: { serverId: string }): React.JSX.Element | null {
  const name = useSavedInviteName(serverId).saved?.name
  if (!name) return null
  return (
    <div className="flex flex-col gap-2">
      <SectionHeader as="h4">Link próprio do servidor</SectionHeader>
      <LinkField label="Link próprio do servidor" link={appInviteLink(name)} />
    </div>
  )
}
