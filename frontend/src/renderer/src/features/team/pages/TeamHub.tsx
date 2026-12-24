import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import HubCard from '../../../shared/ui/HubCard'
import HubScreen from '../../../shared/ui/HubScreen'
import { ChartIcon, FlagIcon, GearIcon, PuzzleIcon, SparkleIcon, WrenchIcon } from '../../../shared/ui/icons'
import { ADMIN_PATH } from '../../admin/lib/adminRoute'
import { useAvisosStore } from '../../announcements/store/avisosStore'
import { HUB_PATH } from '../../improvements/lib/hub'
import { PANEL_PATH } from '../../observability/lib/panelRoute'
import { reviewStat, usePluginReviewStore } from '../../plugins/store/pluginReviewStore'
import { salinhaReportsStat } from '../../reports/lib/reportsStat'
import { useSalinhaReportsStore } from '../../reports/store/salinhaReportsStore'
import { listPendingBots } from '../../bots/api/bots'
import { useLoad } from '../../bots/hooks/useLoad'
import { reviewStat as botReviewStat } from '../../bots/lib/reviewPlan'
import { TEAM_BOTS_PATH, TEAM_PLUGINS_PATH, TEAM_REPORTS_PATH } from '../lib/teamArea'

/** Os cards da área do time: ferramenta nova = um card aqui. */
export function TeamHubView({
  reportsStat,
  pluginsStat = null,
  botsStat = null
}: {
  reportsStat: string | null
  pluginsStat?: string | null
  botsStat?: string | null
}): React.JSX.Element {
  return (
    <HubScreen
      icon={<WrenchIcon className="h-6 w-6 text-brand" />}
      title="Área do time"
      intro="As ferramentas do time da Salinha. Só o time vê esta área."
    >
      <HubCard
        to={ADMIN_PATH}
        icon={<GearIcon className="size-7" />}
        title="Painel do time"
        description="Números, contas, servidores, comunicados, avisos e auditoria."
        stat={null}
        tone={{ glow: 'bg-brand', icon: 'text-brand' }}
      />
      <HubCard
        to={TEAM_REPORTS_PATH}
        icon={<FlagIcon className="size-7" />}
        title="Denúncias"
        description="Analise denúncias de mensagens e perfis enviadas para a equipe."
        stat={reportsStat}
        tone={{ glow: 'bg-danger', icon: 'text-danger' }}
      />
      <HubCard
        to={TEAM_PLUGINS_PATH}
        icon={<PuzzleIcon className="size-7" />}
        title="Plugins"
        description="Aprove os da vitrine, veja as denúncias e tire do ar."
        stat={pluginsStat}
        tone={{ glow: 'bg-warning', icon: 'text-warning' }}
      />
      <HubCard
        to={TEAM_BOTS_PATH}
        icon={<SparkleIcon className="size-7" />}
        title="Bots da vitrine"
        description="Aprove ou recuse os bots que pediram para aparecer."
        stat={botsStat}
        tone={{ glow: 'bg-brand', icon: 'text-brand' }}
      />
      <HubCard
        to={PANEL_PATH}
        icon={<ChartIcon className="size-7" />}
        title="Observabilidade"
        description="Lives, chamadas, servidor, erros e alertas."
        stat={null}
        tone={{ glow: 'bg-success', icon: 'text-success' }}
      />
    </HubScreen>
  )
}

/** Tela inicial da área do time (/time). Quem não é do time cai em Melhorias. */
function TeamHub(): React.JSX.Element | null {
  const loaded = useAvisosStore((s) => s.loaded)
  const isTeam = useAvisosStore((s) => s.canManage)
  const reportsLoaded = useSalinhaReportsStore((s) => s.summaryLoaded)
  const reportsOpen = useSalinhaReportsStore((s) => s.openCount)
  const pluginsStat = usePluginReviewStore((s) => reviewStat(s.pending, s.reports.length))
  const pendingBots = useLoad(isTeam ? 'fila' : null, listPendingBots)

  useEffect(() => {
    if (!isTeam) return
    void useSalinhaReportsStore.getState().loadSummary()
    void usePluginReviewStore.getState().load()
  }, [isTeam])

  if (!loaded) return null
  if (!isTeam) return <Navigate to={HUB_PATH} replace />
  return (
    <TeamHubView
      reportsStat={salinhaReportsStat(reportsLoaded, reportsOpen)}
      pluginsStat={pluginsStat}
      botsStat={botReviewStat(pendingBots.data?.length ?? null)}
    />
  )
}

export default TeamHub
