import { useLocalSearchParams } from 'expo-router'
import { ObservabilityPanel } from '../../../src/features/observability/components/panel/ObservabilityPanel'
import { TeamScreen } from '../../../src/features/team/components/kit/TeamScreen'
import { useGoBack } from '../../../src/features/team/hooks/useGoBack'

// Só devs (docs/OBSERVABILIDADE.md): a permissão é outra, não a do time; quem recusa é cada pedido (403).
export default function ObservabilityRoute() {
  const { aba } = useLocalSearchParams<{ aba?: string }>()
  return (
    <TeamScreen title="Observabilidade" onBack={useGoBack()}>
      <ObservabilityPanel initialTab={aba} />
    </TeamScreen>
  )
}
