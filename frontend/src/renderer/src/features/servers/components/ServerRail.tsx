import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { PlusIcon } from '../../../shared/ui/icons'
import { useServerStore } from '../store/serverStore'
import { useServerRailSync } from '../hooks/useServerRailSync'
import { useRailBadges } from '../hooks/useRailBadges'
import { isHomePath } from '../lib/railHome'
import { RailHomeButton, RailIndicator } from './ServerRailButtons'
import ServerRailFooter from './ServerRailFooter'
import ServerRailList from './ServerRailList'
import RailCall from './RailCall'
import RailDms from './RailDms'
import GuestVisitsRail from '../../guests/components/GuestVisitsRail'
import CreateServerModal from './CreateServerModal'

function ServerRail(): React.JSX.Element {
  const location = useLocation()
  const navigate = useNavigate()
  const clearCurrentServer = useServerStore((s) => s.clearCurrentServer)
  const [createModalOpen, setCreateModalOpen] = useState(false)

  useServerRailSync()
  // A bolinha de propostas só some quando o quadro está aberto.
  const { dmUnread, proposalsBadge } = useRailBadges(location.pathname === '/proposals')

  const goTo = (path: string): void => {
    clearCurrentServer()
    navigate(path)
  }

  return (
    <>
      <aside className="group/rail flex h-full w-18 shrink-0 flex-col items-center overflow-y-auto [scrollbar-width:none] border-r border-subtle bg-tertiary pt-3 backdrop-blur-2xl">
        {/* Início: Mensagens Diretas, Amigos e convites de servidor */}
        <RailHomeButton
          isHome={isHomePath(location.pathname)}
          unread={dmUnread}
          onClick={clearCurrentServer}
        />

        {/* Só esta parte rola: o início em cima e o rodapé embaixo ficam sempre à vista.
            Em janela baixa demais até para ela (min-h), o trilho inteiro rola. */}
        <div
          data-rail-scroll
          className="relative flex min-h-24 w-full flex-1 flex-col items-center gap-2 overflow-y-auto [scrollbar-width:none] py-2 *:shrink-0"
        >
          {/* A chamada privada em que estou */}
          <RailCall onOpen={clearCurrentServer} />

          {/* Quem te mandou mensagem no privado e ainda não foi lida */}
          <RailDms onOpen={clearCurrentServer} />

          <div className="my-1 h-0.5 w-8 rounded-full bg-fg/10" />

          <ServerRailList />

          {/* Visitas: acessos de visitante (link para uma call) da conta */}
          <GuestVisitsRail />

          {/* Add Server Button */}
          <div className="group/rail-item relative flex items-center justify-center">
            <RailIndicator />
            <button
              onClick={() => setCreateModalOpen(true)}
              title="Adicionar um servidor"
              aria-label="Adicionar servidor"
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-[50%] border border-subtle bg-surface text-success transition-all duration-200 hover:rounded-xl hover:bg-success hover:text-white hover:shadow-lg hover:shadow-success/25"
            >
              <PlusIcon className="h-6 w-6" />
            </button>
          </div>
        </div>

        <ServerRailFooter pathname={location.pathname} proposalsBadge={proposalsBadge} onGo={goTo} />
      </aside>

      <CreateServerModal open={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </>
  )
}

export default ServerRail
