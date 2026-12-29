import { memo, useMemo } from 'react'
import { Pressable, StyleSheet, type LayoutRectangle } from 'react-native'
import { radius } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import type { Server } from '../../api/servers'
import { useRailViews } from '../../hooks/useRailViews'
import type { RailDropLook } from '../../lib/railDragSession'
import { RAIL_ICON } from '../../lib/railRects'
import { isSuspended } from '../../lib/suspension'
import { railItemLabel, RailBadges } from './RailBadges'
import type { RailTarget } from './RailMenu'
import { RailSlot } from './RailSlot'

export interface RailIconProps {
  selectedId: string | null
  /** A hora que os prazos de "silenciado" usam. */
  now: number
  onSelect: (serverId: string) => void
  onMenu: (target: RailTarget) => void
  onMeasure: (id: string, box: LayoutRectangle) => void
}

interface RailServerProps extends RailIconProps {
  server: Server
  look: RailDropLook
}

/** O ícone de um servidor: tocar abre, segurar mostra o menu, segurar e arrastar muda de lugar. */
export const RailServer = memo(function RailServer({ server, selectedId, now, look, onSelect, onMenu, onMeasure }: RailServerProps) {
  const view = useRailViews(useMemo(() => [server], [server]), selectedId, now)[0]!
  const suspended = isSuspended(server)
  const selected = selectedId === server.id
  return (
    <RailSlot testID={`rail-${server.id}`} selected={selected} unread={view.badge > 0} look={look} onLayout={(e) => onMeasure(server.id, e.nativeEvent.layout)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={railItemLabel(suspended ? `${server.name} (suspenso)` : server.name, view)}
        accessibilityHint="Segure para as opções"
        accessibilityState={{ selected }}
        onPress={() => onSelect(server.id)}
        onLongPress={() => onMenu({ kind: 'server', id: server.id, name: server.name })}
        style={({ pressed }) => [styles.item, view.dimmed && styles.dimmed, pressed && styles.pressed]}
      >
        <Avatar name={server.name} uri={server.icon_url} size={RAIL_ICON} square animated />
        <RailBadges view={view} suspended={suspended} />
      </Pressable>
    </RailSlot>
  )
})

const styles = StyleSheet.create({
  item: { width: RAIL_ICON, height: RAIL_ICON, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  dimmed: { opacity: 0.5 },
  pressed: { opacity: 0.7, transform: [{ scale: 0.92 }] }
})
