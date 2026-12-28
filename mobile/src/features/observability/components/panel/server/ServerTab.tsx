import { ApiError } from '../../../../../shared/api/client'
import { useNow } from '../../../../../shared/hooks/useNow'
import { LoadPane } from '../../../../team/components/kit/LoadPane'
import { ScrollPane } from '../../../../team/components/kit/ScrollPane'
import { useLoad } from '../../../../team/hooks/useLoad'
import { fetchServerReport, type ServerReport } from '../../../api/serverReport'
import { useSharedLiveReport } from '../../../hooks/liveReportContext'
import { ONLY_DEVS, PANEL_FAILED } from '../texts'
import { ApiBlock } from './ApiBlock'
import { LiveKitBlock } from './LiveKitBlock'
import { VpsBlock } from './VpsBlock'

const load = (days: string): Promise<ServerReport> => fetchServerReport(Number(days))

/** Aba Servidor: a VPS e a API, e o LiveKit (do relatório das lives). Quem não é dev vê o recado uma vez só. */
export function ServerTab({ days }: { days: number }) {
  const now = useNow(60_000)
  const server = useLoad(load, String(days))
  const live = useSharedLiveReport(days)
  const refused = server.state.status === 'error' && server.state.error instanceof ApiError && server.state.error.status === 403
  const reload = (): void => {
    server.reload()
    live.reload()
  }
  return (
    <ScrollPane busy={server.busy || live.busy} onReload={reload}>
      <LoadPane state={server.state} onRetry={server.reload} failedText={PANEL_FAILED} forbidden={ONLY_DEVS}>
        {(report) => (
          <>
            <VpsBlock host={report.host} now={now} />
            <ApiBlock api={report.api} now={now} />
          </>
        )}
      </LoadPane>
      {refused ? null : (
        <LoadPane state={live.state} onRetry={live.reload} failedText={PANEL_FAILED} forbidden={ONLY_DEVS}>
          {(report) => <LiveKitBlock report={report} />}
        </LoadPane>
      )}
    </ScrollPane>
  )
}
