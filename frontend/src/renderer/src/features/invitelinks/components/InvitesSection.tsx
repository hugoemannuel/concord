import { PersonListSkeleton } from '../../../shared/ui/skeleton/layouts'
import Button from '../../../shared/ui/Button'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { Skeleton } from '../../../shared/ui/skeleton/Skeleton'
import { useServerStore } from '../../servers/store/serverStore'
import { useInviteLinks } from '../hooks/useInviteLinks'
import { useSavedInviteName } from '../hooks/useInviteName'
import ActiveInviteList from './ActiveInviteList'
import InviteNameEditor from './InviteNameEditor'

function LoadFailed({ text, onRetry }: { text: string; onRetry: () => void }): React.JSX.Element {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-ds-sm text-muted">{text}</p>
      <Button variant="ghost" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  )
}

function OwnLink({ serverId }: { serverId: string }): React.JSX.Element {
  const { saved, failed, setSaved, reload } = useSavedInviteName(serverId)
  if (failed) return <LoadFailed text="Não foi possível carregar o link próprio." onRetry={reload} />
  if (!saved) return <Skeleton className="h-10 w-full" />
  return <InviteNameEditor serverId={serverId} saved={saved} onSaved={setSaved} />
}

function ActiveInvites({ serverId }: { serverId: string }): React.JSX.Element {
  const { links, failed, now, reload, revoke } = useInviteLinks(serverId, false)
  if (failed) return <LoadFailed text="Não foi possível carregar os convites." onRetry={reload} />
  if (!links) return <PersonListSkeleton count={2} />
  if (links.length === 0) {
    return <p className="text-ds-sm text-muted">Nenhum convite com validade ativo. Quem pode convidar cria um em Convidar amigos.</p>
  }
  return <ActiveInviteList links={links} now={now} showCreator onRevoke={revoke} />
}

/** Configurações › Convites: o link próprio e os convites com validade de todo mundo. */
export default function InvitesSection(): React.JSX.Element | null {
  const serverId = useServerStore((s) => s.currentServer?.id)
  if (!serverId) return null
  return (
    <div className="flex max-w-xl flex-col gap-8">
      <section className="flex flex-col gap-3">
        <SectionHeader>Link próprio</SectionHeader>
        <p className="text-ds-sm text-secondary">
          Um link fácil de lembrar. O código de convite de hoje continua funcionando junto. Quem souber o nome entra no servidor,
          mesmo com o perfil privado.
        </p>
        <OwnLink key={serverId} serverId={serverId} />
      </section>
      <section className="flex flex-col gap-3">
        <SectionHeader>Convites com validade</SectionHeader>
        <p className="text-ds-sm text-secondary">Os links que vencem ou têm limite de usos, de qualquer pessoa do servidor.</p>
        <ActiveInvites key={serverId} serverId={serverId} />
      </section>
    </div>
  )
}
