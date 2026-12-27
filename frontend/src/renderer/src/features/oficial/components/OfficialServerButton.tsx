import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import ServerIcon from '../../../shared/ui/ServerIcon'
import type { OfficialServer } from '../api/officialServer'
import { officialAction } from '../lib/officialCopy'
import { openOfficial } from '../lib/openOfficial'
import { useOfficialServerStore } from '../store/officialServerStore'

export function OfficialServerButtonView({ server, busy, onClick }: {
  server: OfficialServer
  busy: boolean
  onClick: () => void
}): React.JSX.Element {
  const { verb, label } = officialAction(server)
  return (
    <Button variant="ghost" onClick={onClick} loading={busy} aria-label={label} title={label} className="max-w-full">
      {!busy && <ServerIcon name={server.name} iconUrl={server.icon_url} size="sm" shape="md" />}
      <span className="min-w-0 truncate text-strong">{server.name}</span>
      <span className="shrink-0 text-brand">{verb}</span>
    </Button>
  )
}

/** O servidor oficial no canto do rank: quem saiu volta por aqui; quem está nele, abre. */
function OfficialServerButton(): React.JSX.Element | null {
  const navigate = useNavigate()
  const server = useOfficialServerStore((s) => s.server)
  const load = useOfficialServerStore((s) => s.load)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void load()
  }, [load])
  if (!server) return null

  const open = async (): Promise<void> => {
    setBusy(true)
    await openOfficial(server, navigate)
    setBusy(false)
  }
  return <OfficialServerButtonView server={server} busy={busy} onClick={() => void open()} />
}

export default OfficialServerButton
