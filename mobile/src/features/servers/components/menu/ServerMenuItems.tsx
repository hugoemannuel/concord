import { Fragment, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { MenuItem, MenuList } from '../../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { ServerLevelCard } from '../../../serverlevel/components/ServerLevelCard'
import type { Server } from '../../api/servers'
import { useServerMenuActions, type ServerMenuPanel } from '../../hooks/useServerMenuActions'
import { useServerMenuContext } from '../../hooks/useServerMenuContext'
import { insideMenuGroups, railMenuGroups, type ServerMenuItem } from '../../lib/serverMenu'
import { SERVER_MENU_LOOK } from '../../lib/serverMenuLook'
import { HideMutedItem } from './HideMutedItem'
import { MarkServerReadItem } from './MarkReadItems'
import { MuteItem } from './MuteItem'

interface ServerMenuItemsProps {
  server: Server
  /** Só no menu do ícone: criar pasta, mover, subir e descer. */
  moveItems?: ReactNode
  onPanel: (panel: ServerMenuPanel) => void
  onClose: () => void
}

/** Os itens do menu do servidor, conforme o que a pessoa pode fazer: o do nome e o do ícone, cada um no seu arranjo. */
export function ServerMenuItems({ server, moveItems, onPanel, onClose }: ServerMenuItemsProps) {
  const context = useServerMenuContext(server.id)
  const actions = useServerMenuActions(server, onPanel, onClose)
  const draw = (item: ServerMenuItem): ReactNode => {
    if (item === 'moveTo') return <Fragment key={item}>{moveItems}</Fragment>
    if (item === 'markRead') return <MarkServerReadItem key={item} serverId={server.id} onDone={onClose} />
    if (item === 'hideMuted') return <HideMutedItem key={item} serverId={server.id} />
    if (item === 'mute') return <MuteItem key={item} serverId={server.id} onPick={() => onPanel('mute')} onClose={onClose} />
    return <MenuItem key={item} {...SERVER_MENU_LOOK[item]} onPress={actions[item]} />
  }
  return (
    <ModalSheet title={server.name} onClose={onClose}>
      {moveItems ? null : <ServerLevelCard serverId={server.id} onOpen={() => onPanel('level')} />}
      {(moveItems ? railMenuGroups : insideMenuGroups)(context).map((group) => (
        <View key={group[0]} style={styles.group}>
          {group[0] === 'moveTo' ? <Text style={styles.title}>Mover para…</Text> : null}
          <MenuList>{group.map(draw)}</MenuList>
        </View>
      ))}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', paddingHorizontal: spacing.sm }
})
