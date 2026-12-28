import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { listPendingBots } from '../../bots/api/botReview'
import { reviewStat as botStat } from '../../bots/lib/reviewPlan'
import { reviewStat as pluginStat, usePluginReviewStore } from '../../plugins/store/pluginReviewStore'
import { salinhaReportsStat } from '../../reports/lib/reportsStat'
import { useSalinhaReportsStore } from '../../reports/store/salinhaReportsStore'

interface HubStats {
  reports: string | null
  plugins: string | null
  bots: string | null
  busy: boolean
  reload: () => void
}

/** Quantas coisas esperam o time em cada fila; busca de novo sempre que a tela volta a aparecer. */
export function useHubStats(): HubStats {
  const [bots, setBots] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const reports = useSalinhaReportsStore((s) => salinhaReportsStat(s.summaryLoaded, s.openCount))
  const plugins = usePluginReviewStore((s) => pluginStat(s.pending, s.reports.length))

  const reload = useCallback(() => {
    setBusy(true)
    const pendingBots = listPendingBots().then(
      (list) => setBots(list.length),
      () => undefined
    )
    const all = [useSalinhaReportsStore.getState().loadSummary(), usePluginReviewStore.getState().load(), pendingBots]
    void Promise.all(all).finally(() => setBusy(false))
  }, [])
  useFocusEffect(reload)

  return { reports, plugins, bots: botStat(bots), busy, reload }
}
