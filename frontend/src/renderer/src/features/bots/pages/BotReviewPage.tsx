import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { PuzzleIcon } from '../../../shared/ui/icons'
import { useAvisosStore } from '../../announcements/store/avisosStore'
import { HUB_PATH } from '../../improvements/lib/hub'
import { profileCardHandler } from '../../profile/store/profileCardStore'
import { listDirectory, listPendingBots, reviewListing, type Bot, type PublicBot } from '../api/bots'
import BotHeading from '../components/BotHeading'
import LoadGate from '../components/LoadGate'
import { useBusy } from '../hooks/useBusy'
import { useLoad } from '../hooks/useLoad'
import { permissionSummary } from '../lib/botPermissions'
import { reviewNotes } from '../lib/reviewPlan'

type Tab = 'fila' | 'vitrine'

const TABS: { id: Tab; label: string; empty: string }[] = [
  { id: 'fila', label: 'Esperando', empty: 'Nenhum bot esperando.' },
  { id: 'vitrine', label: 'Na vitrine', empty: 'Nenhum bot na vitrine.' }
]

/** Recusar (ou tirar) pede um motivo, que o dono lê. */
function RejectForm({
  busy,
  label,
  onReject,
  onCancel
}: {
  busy: boolean
  label: string
  onReject: (note: string) => void
  onCancel: () => void
}): React.JSX.Element {
  const [note, setNote] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onReject(note.trim())
      }}
      className="flex flex-col gap-2"
    >
      <textarea
        aria-label="Motivo"
        placeholder="O que o dono precisa mudar. Ele lê este texto."
        value={note}
        maxLength={500}
        rows={3}
        onChange={(e) => setNote(e.target.value)}
        className="glass-input resize-y"
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="danger" loading={busy} disabled={!note.trim()}>
          {label}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

function ReviewCard({ bot, tab, onDone }: { bot: Bot | PublicBot; tab: Tab; onDone: () => void }): React.JSX.Element {
  const [rejecting, setRejecting] = useState(false)
  const { busy, run } = useBusy()
  const notes = reviewNotes(bot)
  const rejectLabel = tab === 'fila' ? 'Recusar' : 'Tirar da vitrine'
  const review = (status: 'approved' | 'rejected', note: string): void =>
    void run(async () => {
      await reviewListing(bot.id, status, note)
      showToast.success(status === 'approved' ? 'Bot aprovado.' : 'O dono vai ver o motivo.')
      onDone()
    })

  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-xl border border-subtle bg-surface p-4">
      <BotHeading bot={bot} />
      <p className="whitespace-pre-line break-words text-ds-sm text-normal">{bot.description}</p>
      {bot.bio && <p className="break-words text-ds-sm text-muted">Bio: {bot.bio}</p>}
      <p className="break-words text-ds-xs text-muted">Pede: {permissionSummary(bot.default_permissions)}</p>
      {notes.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {notes.map((n) => (
            <li key={n} className="rounded bg-warning/15 px-2 py-0.5 text-ds-xs font-medium text-warning">
              {n}
            </li>
          ))}
        </ul>
      )}
      {rejecting ? (
        <RejectForm
          busy={busy}
          label={rejectLabel}
          onReject={(note) => review('rejected', note)}
          onCancel={() => setRejecting(false)}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {tab === 'fila' && (
            <Button size="sm" variant="success" loading={busy} onClick={() => review('approved', '')}>
              Aprovar
            </Button>
          )}
          <Button size="sm" variant="ghost" className="text-danger!" onClick={() => setRejecting(true)}>
            {rejectLabel}
          </Button>
          <Button size="sm" variant="ghost" onClick={profileCardHandler(bot.id, bot.name, bot.username, 'right')}>
            Ver o perfil
          </Button>
        </div>
      )}
    </li>
  )
}

function BotReview(): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('fila')
  const bots = useLoad<(Bot | PublicBot)[]>(tab, () => (tab === 'fila' ? listPendingBots() : listDirectory('')))
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary text-strong">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
        <PuzzleIcon size={24} className="text-brand" />
        <h1 className="text-ds-md font-bold text-strong">Bots da vitrine</h1>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto flex max-w-4xl flex-col gap-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quais bots">
            {TABS.map((t) => (
              <Button
                key={t.id}
                size="sm"
                variant={tab === t.id ? 'primary' : 'ghost'}
                aria-pressed={tab === t.id}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </Button>
            ))}
          </div>
          <LoadGate state={bots} failedText="Não foi possível carregar os bots.">
            {(list) =>
              list.length === 0 ? (
                <p className="text-ds-sm text-muted">{TABS.find((t) => t.id === tab)?.empty}</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {list.map((b) => (
                    <ReviewCard key={b.id} bot={b} tab={tab} onDone={bots.reload} />
                  ))}
                </ul>
              )
            }
          </LoadGate>
        </div>
      </main>
    </div>
  )
}

/** Área do time → Bots: aprovar ou recusar quem pediu a vitrine, e tirar de lá. */
export default function BotReviewPage(): React.JSX.Element | null {
  const loaded = useAvisosStore((s) => s.loaded)
  const isTeam = useAvisosStore((s) => s.canManage)
  if (!loaded) return null
  return isTeam ? <BotReview /> : <Navigate to={HUB_PATH} replace />
}
