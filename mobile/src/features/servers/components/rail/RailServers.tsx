import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { UnreadDot } from '../../../chat/components/UnreadBadge'
import { pendingLabel } from '../../../joinrequests/lib/pendingLabel'
import { usePendingCountsStore } from '../../../joinrequests/store/pendingCountsStore'
import type { Server } from '../../api/servers'
import { useServerLayoutLive } from '../../hooks/useServerLayoutLive'
import { reconcileRailLayout, resolveRailEntries, type ResolvedRailFolder } from '../../lib/serverRailLayout'
import { useServerLayoutStore } from '../../store/serverLayoutStore'
import { RailMenu, type RailTarget } from './RailMenu'

const SIZE = 48

interface RailServersProps {
  servers: Server[]
  selectedId: string | null
  onSelect: (serverId: string) => void
  unreadServers: Record<string, number>
}

interface IconProps extends Omit<RailServersProps, 'servers'> {
  server: Server
  onMenu: (target: RailTarget) => void
}

/** O ícone de um servidor: ponto de não lida, selo de pedidos de entrada e, segurando, o menu de mover. */
function RailServer({ server, selectedId, onSelect, unreadServers, onMenu }: IconProps) {
  const requests = usePendingCountsStore((s) => s.counts[server.id] ?? 0)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={requests > 0 ? `${server.name}, ${pendingLabel(requests)}` : server.name}
      accessibilityState={{ selected: selectedId === server.id }}
      onPress={() => onSelect(server.id)}
      onLongPress={() => onMenu({ kind: 'server', id: server.id, name: server.name })}
      style={styles.item}
    >
      <Avatar name={server.name} uri={server.icon_url} size={SIZE} square animated />
      {(unreadServers[server.id] ?? 0) > 0 ? <Dot /> : null}
      {requests > 0 ? (
        <View style={styles.requests}>
          <Ionicons name="person-add" size={11} color={colors.white} />
        </View>
      ) : null}
    </Pressable>
  )
}

function Dot() {
  return (
    <View style={styles.dot}>
      <UnreadDot />
    </View>
  )
}

/** Pasta: recolhida mostra os quatro primeiros ícones; aberta, os servidores dela embaixo. */
function RailFolder({ folder, ...rest }: Omit<IconProps, 'server'> & { folder: ResolvedRailFolder }) {
  const collapsed = useServerLayoutStore((s) => Boolean(s.collapsedFolders[folder.id]))
  const toggle = useServerLayoutStore((s) => s.toggleFolder)
  const hasSelected = folder.servers.some((s) => s.id === rest.selectedId)
  const hasUnread = folder.servers.some((s) => (rest.unreadServers[s.id] ?? 0) > 0)
  return (
    <View style={[styles.folder, collapsed ? null : styles.folderOpen]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Pasta ${folder.name}`}
        accessibilityState={{ expanded: !collapsed, selected: collapsed && hasSelected }}
        onPress={() => toggle(folder.id)}
        onLongPress={() => rest.onMenu({ kind: 'folder', id: folder.id, name: folder.name })}
        style={[styles.item, styles.folderButton, collapsed && hasSelected ? styles.folderSelected : null]}
      >
        {collapsed ? (
          <View style={styles.grid} importantForAccessibility="no-hide-descendants">
            {folder.servers.slice(0, 4).map((s) => (
              <Avatar key={s.id} name={s.name} uri={s.icon_url} size={17} />
            ))}
          </View>
        ) : (
          <Ionicons name="folder-open" size={24} color={colors.interactiveNormal} />
        )}
        {collapsed && hasUnread ? <Dot /> : null}
      </Pressable>
      {collapsed ? null : folder.servers.map((server) => <RailServer key={server.id} server={server} {...rest} />)}
    </View>
  )
}

/** Os servidores do trilho, na ordem e nas pastas da pessoa (as mesmas do computador). */
export function RailServers({ servers, ...rest }: RailServersProps) {
  useServerLayoutLive()
  const items = useServerLayoutStore((s) => s.items)
  const [menu, setMenu] = useState<RailTarget | null>(null)
  return (
    <>
      {resolveRailEntries(items, servers).map((entry) =>
        entry.kind === 'server' ? <RailServer key={entry.server.id} server={entry.server} onMenu={setMenu} {...rest} /> : <RailFolder key={entry.id} folder={entry} onMenu={setMenu} {...rest} />
      )}
      {menu ? <RailMenu target={menu} items={reconcileRailLayout(items, servers)} servers={servers} onClose={() => setMenu(null)} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  item: { width: SIZE, height: SIZE, minHeight: MIN_TOUCH, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', left: -10, top: SIZE / 2 - 4 },
  requests: { position: 'absolute', right: -4, top: -4, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.redStrong, borderWidth: 2, borderColor: colors.bgTertiary },
  folder: { alignItems: 'center', gap: spacing.sm },
  folderOpen: { paddingBottom: 6, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  folderButton: { backgroundColor: colors.bgAccent },
  folderSelected: { borderWidth: 2, borderColor: colors.textStrong },
  grid: { width: 38, flexDirection: 'row', flexWrap: 'wrap', gap: 4 }
})
