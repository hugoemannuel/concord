import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { ServerRankingEntry } from '../../ranking/api/serverRanking'
import { membersText } from '../../ranking/lib/serverRanking'
import { JoinRequestAction } from './JoinRequestAction'

/** Folha aberta ao tocar num servidor do rank: quem é e o pedido de entrada (#783). */
export function JoinRequestSheet({ entry, onClose }: { entry: ServerRankingEntry; onClose: () => void }) {
  return (
    <ModalSheet title={entry.name} onClose={onClose}>
      <View style={styles.body}>
        <Avatar name={entry.name} uri={entry.icon_url} size={72} square />
        <Text style={styles.summary}>
          {`${entry.position}º no rank · Nível ${entry.level} · ${membersText(entry.member_count)}`}
        </Text>
        <View style={styles.action}>
          <JoinRequestAction serverId={entry.server_id} serverName={entry.name} />
        </View>
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: spacing.md, paddingBottom: spacing.md },
  summary: { color: colors.textSecondary, fontSize: fontSize.sm },
  action: { alignSelf: 'stretch' }
})
