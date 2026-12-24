import type { RefObject } from 'react'
import type { ServerPlugin } from '../api/plugins'
import { usePluginSession } from '../hooks/usePluginSession'
import type { PluginPlace } from '../lib/channelFeed'
import { useServerStore } from '../../servers/store/serverStore'
import PluginPanel from './PluginPanel'
import SendConfirmModal from './SendConfirmModal'

/** Um plugin aberto num canal, com a ponte de verdade e a confirmação de envio. */
export default function OpenPluginPanel({
  plugin,
  place,
  testing,
  onClose,
  anchorRef
}: {
  plugin: ServerPlugin
  place: PluginPlace
  /** O autor testando o próprio plugin, que pode nem estar instalado. */
  testing: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
}): React.JSX.Element {
  const session = usePluginSession(plugin, place)
  const channelName = useServerStore((s) => s.channels.find((c) => c.id === place.channelId)?.name ?? '')
  return (
    <PluginPanel plugin={plugin} session={session} canReport={!testing} onClose={onClose} anchorRef={anchorRef}>
      {session.sending !== null && (
        <SendConfirmModal
          pluginName={plugin.name}
          channelName={channelName}
          text={session.sending}
          onAnswer={session.answerSend}
        />
      )}
    </PluginPanel>
  )
}
