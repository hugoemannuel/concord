import { useCallback, useState } from 'react'
import Button from '../../../shared/ui/Button'
import { TabBar } from '../../../shared/ui/TabBar'
import { GamepadIcon, PlusIcon } from '../../../shared/ui/icons'
import { useServerStore } from '../../servers/store/serverStore'
import type { MatchTab, MatchView } from '../api/salinhas'
import DuelCard from '../components/DuelCard'
import MatchCard from '../components/MatchCard'
import PublishModal from '../components/PublishModal'
import { useMatchActions, type MatchActions } from '../hooks/useMatchActions'
import { useSalinhasList } from '../hooks/useSalinhasList'
import { useViewer } from '../hooks/useViewer'
import type { Viewer } from '../lib/matches'
import { useSalinhasStore } from '../store/salinhasStore'

const TABS: { id: MatchTab; label: string }[] = [
  { id: 'vagas', label: 'Vagas abertas' },
  { id: 'duelo', label: 'Duelos' },
  { id: 'mine', label: 'Minhas partidas' }
]

const EMPTY: Record<MatchTab, string> = {
  vagas: 'Nenhuma vaga aberta agora. Que tal publicar a sua?',
  duelo: 'Nenhum desafio no ar. Lance um e veja quem aceita.',
  mine: 'Você ainda não pegou lugar em nenhuma partida.'
}

function MatchList({ tab, viewer, actions }: { tab: MatchTab; viewer: Viewer; actions: MatchActions }): React.JSX.Element {
  const { list, failed } = useSalinhasList(tab)
  if (failed) return <p className="text-ds-sm text-danger">Não deu para carregar as partidas.</p>
  if (!list) return <p className="text-ds-sm text-muted">Carregando…</p>
  if (list.length === 0) return <p className="rounded-lg border border-dashed border-normal p-6 text-center text-ds-sm text-muted">{EMPTY[tab]}</p>
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
      {list.map((m: MatchView) => (
        <li key={m.id} className="min-w-0">
          {m.kind === 'vagas' ? (
            <MatchCard match={m} viewer={viewer} actions={actions} />
          ) : (
            <DuelCard match={m} viewer={viewer} actions={actions} />
          )}
        </li>
      ))}
    </ul>
  )
}

/** Painel do Salinhas em Jogo (canvas, telas 1 e 5): aberto pelo "Ver todas as partidas" da Home e da lista de canais. */
function SalinhasEmJogo(): React.JSX.Element {
  const [tab, setTab] = useState<MatchTab>('vagas')
  const [publishing, setPublishing] = useState(false)
  const viewer = useViewer()
  const actions = useMatchActions()
  const servers = useServerStore((s) => s.servers)
  const load = useSalinhasStore((s) => s.load)
  const tabId = useCallback((id: string) => `salinhas-tab-${id}`, [])
  const published = (m: MatchView): void => {
    setPublishing(false)
    setTab(m.kind === 'vagas' ? 'vagas' : 'duelo')
    void load(m.kind === 'vagas' ? 'vagas' : 'duelo').catch(() => {})
  }
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary text-strong">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-3 border-b border-subtle px-4 py-2">
        <GamepadIcon className="size-6 text-brand" />
        <h1 className="flex-1 text-ds-md font-bold text-strong">Salinhas em Jogo</h1>
        <Button variant="contrast" icon={PlusIcon} className="hidden sm:inline-flex" onClick={() => setPublishing(true)} disabled={servers.length === 0}>
          Publicar partida
        </Button>
      </header>
      <TabBar tabs={TABS} active={tab} onSelect={(id) => setTab(id as MatchTab)} panelId="salinhas-panel" tabId={tabId} label="Tipo de partida" />
      <main id="salinhas-panel" role="tabpanel" aria-labelledby={tabId(tab)} className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-5">
          <p className="text-ds-sm text-secondary">Complete o time com gente de outros servidores ou desafie uma salinha inteira.</p>
          <MatchList tab={tab} viewer={viewer} actions={actions} />
        </div>
      </main>
      <div className="shrink-0 border-t border-subtle p-3 sm:hidden">
        <Button variant="contrast" size="lg" icon={PlusIcon} className="w-full" onClick={() => setPublishing(true)} disabled={servers.length === 0}>
          Publicar partida
        </Button>
      </div>
      {publishing && <PublishModal servers={servers} onClose={() => setPublishing(false)} onPublished={published} />}
    </div>
  )
}

export default SalinhasEmJogo
