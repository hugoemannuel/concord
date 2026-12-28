import { useLocalSearchParams } from 'expo-router'
import { ErrorGroupDetail } from '../../../../src/features/errorReports/components/panel/ErrorGroupDetail'
import { DEFAULT_DAYS, daysIn, PERIODS } from '../../../../src/features/observability/lib/panel/periods'
import { TeamScreen } from '../../../../src/features/team/components/kit/TeamScreen'
import { useGoBack } from '../../../../src/features/team/hooks/useGoBack'

export default function ErrorGroupRoute() {
  const { id, dias } = useLocalSearchParams<{ id: string; dias?: string }>()
  return (
    <TeamScreen title="Erro" onBack={useGoBack()}>
      <ErrorGroupDetail fingerprint={id} days={daysIn(PERIODS, Number(dias ?? DEFAULT_DAYS))} />
    </TeamScreen>
  )
}
