import { StyleSheet, View } from 'react-native'
import { UnreadBadge } from '../../chat/components/UnreadBadge'
import { useProposalsBadge } from '../hooks/useProposalsBadge'

/** Selo do diamante no trilho: propostas novas em votação e marcações em comentários. */
export function ProposalsBadge() {
  const count = useProposalsBadge()
  if (count === 0) return null
  return (
    <View style={styles.badge}>
      <UnreadBadge count={count} />
    </View>
  )
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', right: -6, bottom: -6 }
})
