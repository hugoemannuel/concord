import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import type { ForumSettings } from '../api/forum'
import { needsTag } from '../lib/forumTags'
import { MAX_POST_TAGS } from '../lib/postForm'
import { TagChip } from './TagChip'

/** As etiquetas de um post: até 5; obrigatória se o fórum pedir. */
export function PostTagsField({ settings, chosen, onToggle }: { settings: ForumSettings; chosen: string[]; onToggle: (id: string) => void }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{`Etiquetas ${needsTag(settings) ? '(escolha pelo menos uma)' : `(até ${MAX_POST_TAGS})`}`}</Text>
      <View style={styles.tags}>
        {settings.tags.map((tag) => (
          <TagChip key={tag.id} role="checkbox" tag={tag} selected={chosen.includes(tag.id)} onPress={() => onToggle(tag.id)} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }
})
