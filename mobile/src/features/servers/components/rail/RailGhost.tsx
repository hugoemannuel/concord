import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { colors, radius } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import type { Server } from '../../api/servers'
import { RAIL_ICON } from '../../lib/railRects'
import type { RailDragSource } from '../../lib/serverRailDrop'
import type { ResolvedRailEntry } from '../../lib/serverRailLayout'
import { FolderGrid } from './RailFolder'

interface RailGhostProps {
  source: RailDragSource
  servers: Server[]
  entries: ResolvedRailEntry[]
  y: SharedValue<number>
}

/** O ícone que segue o dedo enquanto a pessoa arrasta. */
export function RailGhost({ source, servers, entries, y }: RailGhostProps) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: 1.12 }] }))
  const server = source.kind === 'server' ? servers.find((s) => s.id === source.serverId) : undefined
  const folder = source.kind === 'folder' ? entries.find((e) => e.kind === 'folder' && e.id === source.folderId) : undefined
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.ghost, style]}>
      {server ? <Avatar name={server.name} uri={server.icon_url} size={RAIL_ICON} square /> : null}
      {folder?.kind === 'folder' ? (
        <View style={styles.folder}>
          <FolderGrid servers={folder.servers} />
        </View>
      ) : null}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  ghost: { position: 'absolute', top: 0, zIndex: 10, elevation: 8, borderRadius: radius.lg, backgroundColor: colors.bgFloating },
  folder: { width: RAIL_ICON, height: RAIL_ICON, alignItems: 'center', justifyContent: 'center' }
})
