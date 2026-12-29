import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, View } from 'react-native'
import { colors, radius } from '../../../../shared/theme/tokens'
import { UnreadBadge } from '../../../chat/components/UnreadBadge'
import { unreadLabel } from '../../../chat/lib/unreadCounts'
import { pendingLabel } from '../../../joinrequests/lib/pendingLabel'
import type { ServerRailView } from '../../lib/serverRailView'

/** O que o leitor de tela diz do ícone: nome, não lidas, chamada e pedidos de entrada. */
export function railItemLabel(name: string, view: ServerRailView): string {
  const voice = view.voice === 'mine' ? 'em chamada' : view.voice === 'active' ? 'chamada em andamento' : null
  return [name, view.badge > 0 ? unreadLabel(view.badge) : null, voice, view.requests > 0 ? pendingLabel(view.requests) : null].filter(Boolean).join(', ')
}

/** Os selos do ícone (o ServerRailBadges do desktop): não lidas embaixo, voz em cima, pedidos de entrada do outro lado. Suspenso, só a marca dele. */
export function RailBadges({ view, suspended = false }: { view: ServerRailView; suspended?: boolean }) {
  if (suspended) {
    return (
      <View testID="rail-suspenso" style={[styles.round, styles.suspended]}>
        <Ionicons name="ban" size={12} color={colors.white} />
      </View>
    )
  }
  return (
    <>
      {view.badge > 0 ? (
        <View style={styles.unread}>
          <UnreadBadge count={view.badge} />
        </View>
      ) : null}
      {view.voice ? (
        <View testID={`rail-voice-${view.voice}`} style={[styles.round, styles.voice, view.voice === 'mine' && styles.mine]}>
          <Ionicons name="volume-high" size={11} color={view.voice === 'mine' ? colors.white : colors.textPositive} />
        </View>
      ) : null}
      {view.requests > 0 ? (
        <View style={[styles.round, styles.requests]}>
          <Ionicons name="person-add" size={11} color={colors.white} />
        </View>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  unread: { position: 'absolute', right: -6, bottom: -6 },
  round: { position: 'absolute', width: 22, height: 22, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bgTertiary },
  voice: { right: -6, top: -6, backgroundColor: colors.bgAccent },
  mine: { backgroundColor: colors.greenStrong },
  requests: { left: -6, bottom: -6, backgroundColor: colors.redStrong },
  suspended: { right: -6, bottom: -6, backgroundColor: colors.redStrong }
})
