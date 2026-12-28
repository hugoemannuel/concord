import { useState, type ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { Topic } from '../../topics/api/topics'
import { TopicChangeSheet } from '../../topics/components/TopicChangeSheet'
import type { ForumSettings, ForumTag } from '../api/forum'
import { useForumSettings } from '../hooks/useForumSettings'
import { keepTags, needsTag, tagsOf } from '../lib/forumTags'
import { toggleTag } from '../lib/postForm'
import { PostTagsField } from './PostTagsField'
import { TagBadge } from './TagChip'

/** As etiquetas do post (nada, se não tem nenhuma). */
export function TagRow({ tags, children }: { tags: ForumTag[]; children?: ReactNode }) {
  if (tags.length === 0) return null
  return (
    <View style={styles.tags}>
      {tags.map((tag) => (
        <TagBadge key={tag.id} tag={tag} />
      ))}
      {children}
    </View>
  )
}

/** As etiquetas do post aberto, embaixo do cabeçalho dele. */
export function PostTagsBar({ topic }: { topic: Topic }) {
  const { settings } = useForumSettings(topic.parent_id)
  const tags = tagsOf(settings?.tags, topic.tag_ids)
  if (tags.length === 0) return null
  return (
    <View style={styles.bar}>
      <TagRow tags={tags} />
    </View>
  )
}

function PostTagsForm({ topic, settings, onClose }: { topic: Topic; settings: ForumSettings; onClose: () => void }) {
  const [chosen, setChosen] = useState(topic.tag_ids)
  // Etiqueta apagada do fórum não volta para o servidor.
  const ids = keepTags(settings, chosen)
  return (
    <TopicChangeSheet title="Editar etiquetas" topic={topic} change={{ tag_ids: ids }} disabled={needsTag(settings) && ids.length === 0} onClose={onClose}>
      {settings.tags.length === 0 ? <Text style={styles.empty}>Este fórum ainda não tem etiquetas.</Text> : <PostTagsField settings={settings} chosen={ids} onToggle={(id) => setChosen(toggleTag(ids, id))} />}
    </TopicChangeSheet>
  )
}

/** Trocar as etiquetas do post; o formulário espera os ajustes do fórum, senão salvaria sem nenhuma. */
export function EditPostTagsSheet({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const { settings, loaded, retry } = useForumSettings(topic.parent_id)
  if (settings) return <PostTagsForm topic={topic} settings={settings} onClose={onClose} />
  return (
    <ModalSheet title="Editar etiquetas" onClose={onClose}>
      <ForumSettingsWait loaded={loaded} onRetry={retry} />
    </ModalSheet>
  )
}

/** Enquanto os ajustes do fórum não chegam, ou quando a busca falhou. */
export function ForumSettingsWait({ loaded, onRetry }: { loaded: boolean; onRetry: () => void }) {
  if (!loaded) return <ActivityIndicator accessibilityLabel="Carregando ajustes do fórum" color={colors.textMuted} />
  return (
    <View style={styles.failed}>
      <Banner message="Não foi possível abrir os ajustes do fórum." />
      <Button title="Tentar de novo" variant="secondary" onPress={onRetry} />
    </View>
  )
}

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  bar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  failed: { gap: spacing.md }
})
