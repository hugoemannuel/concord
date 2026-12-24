import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { GamepadIcon } from '../../../shared/ui/icons'
import type { MatchView } from '../api/salinhas'
import DuelSides from '../components/DuelSides'
import MatchAction from '../components/MatchAction'
import MatchManage from '../components/MatchManage'
import MatchMeta from '../components/MatchMeta'
import SeatList from '../components/SeatList'
import { useMatchActions, type MatchActions } from '../hooks/useMatchActions'
import { usePostViewer } from '../hooks/usePostViewer'
import { SALINHAS_PATH, filledCount, freeLabel, freeSeats, seatsOf, type Viewer } from '../lib/matches'
import { useSalinhasStore } from '../store/salinhasStore'

function Sides({ match, me }: { match: MatchView; me: string | null }): React.JSX.Element {
  if (match.kind === 'vagas') return <SeatList seats={seatsOf(match, 'a')} me={me} />
  return (
    <div className="flex flex-col gap-4">
      <DuelSides a={match.server} b={match.challenger} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section aria-label={match.server.name} className="flex flex-col gap-2">
          <SeatList seats={seatsOf(match, 'a')} me={me} />
        </section>
        <section aria-label={match.challenger?.name ?? 'Quem aceita'} className="flex flex-col gap-2">
          <SeatList seats={seatsOf(match, 'b')} me={me} />
        </section>
      </div>
    </div>
  )
}

/** O detalhe sem dados: recebe a partida (undefined enquanto carrega). */
export function MatchDetail({
  match,
  missing,
  viewer,
  actions
}: {
  match: MatchView | undefined
  missing: boolean
  viewer: Viewer
  actions: MatchActions
}): React.JSX.Element {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary text-strong">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
        <GamepadIcon className="size-6 text-brand" />
        <Link to={SALINHAS_PATH} className="focus-ring rounded text-ds-md font-bold text-strong hover:underline">
          Salinhas em Jogo
        </Link>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto flex max-w-4xl flex-col gap-5">
          {!match && <p className="text-ds-sm text-muted">{missing ? 'Esta partida não está mais disponível.' : 'Carregando…'}</p>}
          {match && (
            <>
              <div className="flex flex-col gap-1">
                <h1 className="text-ds-xl font-bold text-strong">
                  {match.kind === 'vagas' ? match.game : `Duelo de ${match.game} · ${match.team_size} contra ${match.team_size}`}
                </h1>
                <p className="text-ds-sm text-secondary">
                  call {match.channel_name} da {match.server.name}
                  {match.status !== 'open' && ' · encerrada'}
                </p>
              </div>
              <MatchMeta
                startsAt={match.starts_at}
                extra={match.kind === 'vagas' ? freeLabel(freeSeats(match)) : `${filledCount(match)} de ${match.team_size * 2} confirmados`}
              />
              {match.note && <p className="break-words text-ds-sm text-secondary">{match.note}</p>}
              <Sides match={match} me={viewer.userId} />
              {match.status === 'open' && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end [&>*]:sm:min-w-56">
                  <MatchManage match={match} viewer={viewer} actions={actions} />
                  <MatchAction match={match} viewer={viewer} actions={actions} inDetail />
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}

/** Detalhe da partida (canvas, tela 3): quem confirmou e o que dá para fazer. */
function MatchPage(): React.JSX.Element {
  const { id = '' } = useParams()
  const match = useSalinhasStore((s) => s.byId[id])
  const missing = useSalinhasStore((s) => Boolean(s.missing[id]))
  const loadOne = useSalinhasStore((s) => s.loadOne)
  // Com Gerenciar servidor no servidor aberto: aceitar o desafio ou remover a partida dele.
  const { viewer } = usePostViewer()
  const actions = useMatchActions()
  useEffect(() => {
    void loadOne(id)
  }, [id, loadOne])
  return <MatchDetail match={match} missing={missing} viewer={viewer} actions={actions} />
}

export default MatchPage
