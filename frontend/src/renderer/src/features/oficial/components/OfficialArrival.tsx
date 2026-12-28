import { useEffect, type ReactNode } from 'react'
import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { useOfficialServerStore } from '../store/officialServerStore'
import OfficialIntroModal from './OfficialIntroModal'

/**
 * Na primeira vez no servidor oficial, a janela dele vem antes de tudo: as
 * boas-vindas (children) só fazem sentido para quem decidiu ficar.
 */
function OfficialArrival({ server, children }: { server: { id: string; official?: boolean }; children: ReactNode }): React.JSX.Element | null {
  const official = useOfficialServerStore((s) => s.server)
  const checked = useOfficialServerStore((s) => s.checked)
  const load = useOfficialServerStore((s) => s.load)
  useEffect(() => {
    if (server.official) void load()
  }, [server.id, server.official, load])
  // Saiu da tela do servidor com as boas-vindas abertas: elas não seguram mais os anúncios.
  useEffect(() => () => useBoasVindasStore.getState().release(server.id), [server.id])
  if (!server.official) return <>{children}</>
  if (!checked) return null
  return official?.intro_pending ? <OfficialIntroModal server={official} /> : <>{children}</>
}

export default OfficialArrival
