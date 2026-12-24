import { StyleSheet, Text } from 'react-native'
import { colors, radius } from '../../../shared/theme/tokens'
import type { AuthorTag as Tag } from '../lib/richMessage'

/** Selo "BOT" ou "Webhook" ao lado do nome. */
export function AuthorTag({ tag }: { tag: Tag | null }) {
  return tag ? <Text style={styles.tag}>{tag}</Text> : null
}

const styles = StyleSheet.create({
  tag: { paddingHorizontal: 5, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.brand, color: colors.white, fontSize: 10, lineHeight: 16, fontWeight: '700' }
})
