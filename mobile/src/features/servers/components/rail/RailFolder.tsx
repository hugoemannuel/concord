import { Ionicons } from '@expo/vector-icons'
import { useMemo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import type { Server } from '../../api/servers'
import { useRailViews } from '../../hooks/useRailViews'
import { railDropLook, type RailDrag, type RailDropLook } from '../../lib/railDragSession'
import { RAIL_ICON } from '../../lib/railRects'
import type { ResolvedRailFolder } from '../../lib/serverRailLayout'
import { folderRailView } from '../../lib/serverRailView'
import { useServerLayoutStore } from '../../store/serverLayoutStore'
import { railItemLabel, RailBadges } from './RailBadges'
import { RailServer, type RailIconProps } from './RailServer'
import { RailSlot } from './RailSlot'

/** Os quatro primeiros ícones de uma pasta recolhida. */
export function FolderGrid({ servers }: { servers: Server[] }) {
  return (
    <View style={styles.grid} importantForAccessibility="no-hide-descendants">
      {servers.slice(0, 4).map((s) => (
        <Avatar key={s.id} name={s.name} uri={s.icon_url} size={17} />
      ))}
    </View>
  )
}

interface FolderButtonProps extends Pick<RailIconProps, 'selectedId' | 'now' | 'onMenu'> {
  folder: ResolvedRailFolder
  collapsed: boolean
  look: RailDropLook
}

/** O botão da pasta: recolhida junta os selos de todos os servidores dela. */
function FolderButton({ folder, collapsed, look, selectedId, now, onMenu }: FolderButtonProps) {
  const toggle = useServerLayoutStore((s) => s.toggleFolder)
  const ids = useMemo(() => folder.servers.map((s) => s.id), [folder.servers])
  const hasSelected = selectedId !== null && ids.includes(selectedId)
  const view = folderRailView(useRailViews(ids, selectedId, now), hasSelected)
  const label = `Pasta ${folder.name}`
  return (
    <RailSlot selected={collapsed && hasSelected} unread={collapsed && view.badge > 0} look={look === 'inside' ? 'inside' : null}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={collapsed ? railItemLabel(label, view) : label}
        accessibilityHint="Segure para as opções"
        accessibilityState={{ expanded: !collapsed, selected: collapsed && hasSelected }}
        onPress={() => toggle(folder.id)}
        onLongPress={() => onMenu({ kind: 'folder', id: folder.id, name: folder.name })}
        style={({ pressed }) => [styles.button, collapsed && view.dimmed && styles.dimmed, pressed && styles.pressed]}
      >
        {collapsed ? <FolderGrid servers={folder.servers} /> : <Ionicons name="folder-open" size={24} color={colors.textBrand} />}
        {collapsed ? <RailBadges view={view} /> : null}
      </Pressable>
    </RailSlot>
  )
}

/** Pasta: recolhida mostra os quatro primeiros ícones; aberta, os servidores dela embaixo. */
export function RailFolder({ folder, drag, ...rest }: RailIconProps & { folder: ResolvedRailFolder; drag: RailDrag | null }) {
  const collapsed = useServerLayoutStore((s) => Boolean(s.collapsedFolders[folder.id]))
  const look = railDropLook(drag, folder.id)
  return (
    <RailSlot testID={`rail-${folder.id}`} look={look === 'inside' ? null : look} onLayout={(e) => rest.onMeasure(folder.id, e.nativeEvent.layout)}>
      <View style={[styles.folder, collapsed ? null : styles.open]}>
        <FolderButton folder={folder} collapsed={collapsed} look={look} {...rest} />
        {collapsed ? null : folder.servers.map((server) => <RailServer key={server.id} server={server} look={railDropLook(drag, server.id)} {...rest} />)}
      </View>
    </RailSlot>
  )
}

const styles = StyleSheet.create({
  folder: { alignItems: 'center', gap: spacing.sm },
  open: { paddingBottom: 6, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  button: { width: RAIL_ICON, height: RAIL_ICON, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgAccent },
  dimmed: { opacity: 0.5 },
  pressed: { opacity: 0.7, transform: [{ scale: 0.92 }] },
  grid: { width: 38, flexDirection: 'row', flexWrap: 'wrap', gap: 4 }
})
