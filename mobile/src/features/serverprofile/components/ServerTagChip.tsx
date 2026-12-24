import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, radius } from '../../../shared/theme/tokens'
import { TagBadgeIcon } from '../../../shared/ui/icons/serverTagBadges'
import type { ServerTag } from '../api/serverProfile'
import { useUserServerTag } from '../hooks/useUserServerTag'
import { useServerCardStore } from '../store/serverCardStore'

type TagLook = Pick<ServerTag, 'name' | 'badge' | 'color'>

/** O emblema na cor do servidor e o nome. Sem toque: prévias e linhas que já são um botão. */
export function ServerTagPreview({ tag }: { tag: TagLook }) {
  return (
    <View style={styles.chip}>
      <TagBadgeIcon badge={tag.badge} color={tag.color} size={12} />
      <Text style={styles.text}>{tag.name}</Text>
    </View>
  )
}

/** A tag que a pessoa usa, ao lado do nome dela; tocar abre o cartão do servidor (menos em `still`). */
export function UserServerTag({ userId, still = false }: { userId: string | undefined; still?: boolean }) {
  const tag = useUserServerTag(userId)
  if (!tag) return null
  if (still) return <ServerTagPreview tag={tag} />
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Tag do servidor: ${tag.name}. Abrir o cartão do servidor`} hitSlop={14} onPress={() => useServerCardStore.getState().open(tag.server_id)}>
      <ServerTagPreview tag={tag} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4, paddingVertical: 1, borderRadius: radius.sm, backgroundColor: colors.bgAccent },
  text: { color: colors.textStrong, fontSize: 10, fontWeight: '700' }
})
