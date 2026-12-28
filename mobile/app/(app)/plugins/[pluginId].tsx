import { useLocalSearchParams, useRouter } from 'expo-router'
import { PluginLinkScreen } from '../../../src/features/plugins/components/PluginLinkScreen'
import { inviteRouteProps } from '../../../src/features/servers/lib/inviteRoute'

// salinha://plugins/<id> e o link de plugin tocado no chat caem aqui.
export default function PluginLinkRoute() {
  const router = useRouter()
  const { pluginId } = useLocalSearchParams<{ pluginId: string }>()
  return <PluginLinkScreen key={pluginId} pluginId={pluginId} onBack={inviteRouteProps(undefined, router).onClose} />
}
