import { useLocalSearchParams } from 'expo-router'
import { PluginLinkScreen } from '../../../src/features/plugins/components/PluginLinkScreen'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

// salinha://plugins/<id> e o link de plugin tocado no chat caem aqui.
export default function PluginLinkRoute() {
  const goBack = useGoBack()
  const { pluginId } = useLocalSearchParams<{ pluginId: string }>()
  return <PluginLinkScreen key={pluginId} pluginId={pluginId} onBack={goBack} />
}
