import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import { useNow } from '../../../../shared/hooks/useNow'
import { useStableCallback } from '../../../../shared/hooks/useStableCallback'
import { spacing } from '../../../../shared/theme/tokens'
import type { Server } from '../../api/servers'
import { useRailDrag } from '../../hooks/useRailDrag'
import type { RailScroller } from '../../hooks/useRailScroller'
import { useServerLayoutLive } from '../../hooks/useServerLayoutLive'
import { railDropLook } from '../../lib/railDragSession'
import type { RailDragSource } from '../../lib/serverRailDrop'
import { reconcileRailLayout, resolveRailEntries, type ResolvedRailEntry } from '../../lib/serverRailLayout'
import { useServerLayoutStore } from '../../store/serverLayoutStore'
import { RailFolder } from './RailFolder'
import { RailGhost } from './RailGhost'
import { RailMenu, type RailTarget } from './RailMenu'
import { RailServer } from './RailServer'

interface RailServersProps {
  servers: Server[]
  selectedId: string | null
  onSelect: (serverId: string) => void
  /** A rolagem do trilho: arrastar até a ponta rola a lista. */
  scroller?: RailScroller
}

/** O nome do que a pessoa segurou, para o título do menu. */
function menuTarget(source: RailDragSource, servers: Server[], entries: ResolvedRailEntry[]): RailTarget | null {
  if (source.kind === 'server') {
    const server = servers.find((s) => s.id === source.serverId)
    return server ? { kind: 'server', id: server.id, name: server.name } : null
  }
  const folder = entries.find((e) => e.kind === 'folder' && e.id === source.folderId)
  return folder?.kind === 'folder' ? { kind: 'folder', id: folder.id, name: folder.name } : null
}

/** Os servidores do trilho, na ordem e nas pastas da pessoa (as mesmas do computador). */
export function RailServers({ servers, selectedId, onSelect, scroller }: RailServersProps) {
  useServerLayoutLive()
  const now = useNow()
  const saved = useServerLayoutStore((s) => s.items)
  const items = useMemo(() => reconcileRailLayout(saved, servers), [saved, servers])
  const entries = useMemo(() => resolveRailEntries(saved, servers), [saved, servers])
  const [menu, setMenu] = useState<RailTarget | null>(null)
  const { gesture, drag, ghostY, onListLayout, measure } = useRailDrag({ items, scroller, onHold: (source) => setMenu(menuTarget(source, servers, entries)) })
  const icon = { selectedId, now, onSelect: useStableCallback(onSelect), onMenu: setMenu, onMeasure: measure }
  return (
    <>
      <GestureDetector gesture={gesture}>
        <View collapsable={false} onLayout={(e) => onListLayout(e.nativeEvent.layout)} style={styles.list}>
          {entries.map((entry) =>
            entry.kind === 'server' ? (
              <RailServer key={entry.server.id} server={entry.server} look={railDropLook(drag, entry.server.id)} {...icon} />
            ) : (
              <RailFolder key={entry.id} folder={entry} drag={drag} {...icon} />
            )
          )}
          {drag ? <RailGhost source={drag.source} servers={servers} entries={entries} y={ghostY} /> : null}
        </View>
      </GestureDetector>
      {menu ? <RailMenu target={menu} items={items} servers={servers} onClose={() => setMenu(null)} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  list: { alignItems: 'center', gap: spacing.sm }
})
