import { SheetOption } from '../../../chat/components/ChannelOptionsSheet'
import { usePluginsStore } from '../../store/pluginsStore'

/** "Plugins" nas opções do canal, só onde há algum instalado (o quebra-cabeça da barra do canal no desktop). */
export function PluginsOption({ serverId, onPress }: { serverId: string; onPress: () => void }) {
  const some = usePluginsStore((s) => Boolean(s.byServer[serverId]?.length))
  return some ? <SheetOption icon="extension-puzzle-outline" label="Plugins" onPress={onPress} /> : null
}
