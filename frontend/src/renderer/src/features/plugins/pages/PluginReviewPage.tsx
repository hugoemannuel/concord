import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import { PuzzleIcon } from '../../../shared/ui/icons'
import { PersonListSkeleton } from '../../../shared/ui/skeleton/layouts'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { useAvisosStore } from '../../announcements/store/avisosStore'
import { HUB_PATH } from '../../improvements/lib/hub'
import type { Plugin } from '../api/plugins'
import ReportsList from '../components/review/ReportsList'
import ReviewCard from '../components/review/ReviewCard'
import SearchAllPlugins from '../components/review/SearchAllPlugins'
import { TOUCH_BUTTONS } from '../lib/touchButtons'
import { usePluginReviewStore } from '../store/pluginReviewStore'

function Queue({ pending }: { pending: Plugin[] }): React.JSX.Element {
  if (pending.length === 0) return <p className="text-ds-sm text-muted">Nada esperando você.</p>
  return (
    <ul className="flex flex-col gap-3">
      {pending.map((p) => (
        <ReviewCard key={p.id} plugin={p} />
      ))}
    </ul>
  )
}

function PluginReviewView(): React.JSX.Element {
  const { pending, reports, failed, load } = usePluginReviewStore()
  const [opened, setOpened] = useState('')

  useEffect(() => void load(), [load])

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
        <PuzzleIcon size={24} className="text-brand" />
        <h1 className="text-ds-md font-bold text-strong">Plugins</h1>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className={`mx-auto flex max-w-4xl flex-col gap-8 ${TOUCH_BUTTONS}`}>
          {failed && (
            <div className="flex flex-col items-start gap-3">
              <p className="text-ds-sm text-muted">Não foi possível carregar a fila.</p>
              <Button variant="ghost" onClick={() => void load()}>
                Tentar de novo
              </Button>
            </div>
          )}
          <section className="flex flex-col gap-3">
            <SectionHeader as="h2" count={pending?.length}>
              Pedidos para a vitrine
            </SectionHeader>
            {pending ? <Queue pending={pending} /> : !failed && <PersonListSkeleton count={2} />}
          </section>
          <section className="flex flex-col gap-3">
            <SectionHeader as="h2" count={reports.length}>
              Denúncias
            </SectionHeader>
            <ReportsList reports={reports} onFind={setOpened} />
          </section>
          <SearchAllPlugins query={opened} onQuery={setOpened} />
        </div>
      </main>
    </div>
  )
}

/** Área do time → Plugins: a fila da vitrine, as denúncias e a busca em todos. */
export default function PluginReviewPage(): React.JSX.Element | null {
  const loaded = useAvisosStore((s) => s.loaded)
  const isTeam = useAvisosStore((s) => s.canManage)
  if (!loaded) return null
  return isTeam ? <PluginReviewView /> : <Navigate to={HUB_PATH} replace />
}
