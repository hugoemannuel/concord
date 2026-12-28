// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/pages/PluginLinkPage.tsx).
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { BotScreenFrame } from '../../bots/components/BotScreenFrame'
import { LoadGate } from '../../bots/components/LoadGate'
import { useLoad } from '../../bots/hooks/useLoad'
import { fetchPlugin, type Plugin } from '../api/plugins'
import { pluginErrorText } from '../lib/pluginErrors'
import { parsePluginId } from '../lib/pluginLink'
import { InstallPlugin } from './InstallPlugin'
import { PluginHeading } from './PluginHeading'

type Linked = { plugin: Plugin } | { error: string }

/** O erro vira resposta: o texto depende do que o servidor disse. */
const readLinked = (pluginId: string): Promise<Linked> => fetchPlugin(pluginId).then((plugin) => ({ plugin }), (err: unknown) => ({ error: pluginErrorText(err) }))

function LinkedPlugin({ linked, onRetry }: { linked: Linked; onRetry: () => void }) {
  if ('error' in linked) return <LoadFailed text={linked.error} onRetry={onRetry} />
  return (
    <>
      <PluginHeading plugin={linked.plugin} />
      <InstallPlugin plugin={linked.plugin} />
    </>
  )
}

/** /plugins/<id>: o que é o plugin do link, o que ele pede e onde instalar. */
export function PluginLinkScreen({ pluginId: raw, onBack }: { pluginId: string | undefined; onBack: () => void }) {
  const pluginId = parsePluginId(raw)
  const linked = useLoad(pluginId, () => readLinked(pluginId ?? ''))
  return (
    <BotScreenFrame title="Plugin" onBack={onBack}>
      {pluginId ? (
        <LoadGate state={linked} failedText="Não foi possível concluir a ação.">
          {(found) => <LinkedPlugin linked={found} onRetry={linked.reload} />}
        </LoadGate>
      ) : (
        <Text accessibilityRole="alert" style={styles.wrong}>
          Este link de plugin não vale.
        </Text>
      )}
    </BotScreenFrame>
  )
}

const styles = StyleSheet.create({ wrong: { color: colors.textMuted, fontSize: fontSize.md } })
