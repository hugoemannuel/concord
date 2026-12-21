import { useRef, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, MAX_CONTENT_WIDTH, radius, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { AttachMenu } from '../../chat/components/AttachMenu'
import { ChannelHeader } from '../../chat/components/ChannelHeader'
import { ComposerAttachments } from '../../chat/components/ComposerAttachments'
import { MentionSuggestions } from '../../chat/components/MentionSuggestions'
import type { MentionSuggestion } from '../../chat/lib/mentions'
import { MAX_TOPIC_NAME } from '../../topics/lib/topicTexts'
import type { ForumSettings, Post } from '../api/forum'
import { usePostForm } from '../hooks/usePostForm'
import { MAX_POST_TAGS } from '../lib/postForm'
import { TagChip } from './TagChip'

/** As etiquetas do post novo (até 5; obrigatória se o fórum pedir). */
function TagPicker({ settings, chosen, onToggle }: { settings: ForumSettings | null; chosen: string[]; onToggle: (id: string) => void }) {
  if (!settings || settings.tags.length === 0) return null
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{settings.require_tag ? `Etiquetas (pelo menos uma, até ${MAX_POST_TAGS})` : `Etiquetas (até ${MAX_POST_TAGS})`}</Text>
      <View style={styles.tags}>
        {settings.tags.map((tag) => (
          <TagChip key={tag.id} role="checkbox" tag={tag} selected={chosen.includes(tag.id)} onPress={() => onToggle(tag.id)} />
        ))}
      </View>
    </View>
  )
}

interface PostFormScreenProps {
  channelId: string
  forumName: string
  serverId?: string
  /** Publicou: quem chamou abre o post. */
  onCreated: (post: Post) => void
  onBack: () => void
}

/** Post novo no fórum: título, mensagem com "@" e anexos, e as etiquetas. */
export function PostFormScreen({ channelId, forumName, serverId, onCreated, onBack }: PostFormScreenProps) {
  const form = usePostForm({ channelId, serverId, onCreated })
  const [picking, setPicking] = useState(false)
  const { top } = useSafeAreaInsets()
  const { composer, attachments, settings } = form
  const input = useRef<TextInputInstance>(null)
  /** Como no campo do chat: o cursor vai para depois da menção, no próximo quadro (com o texto novo já no campo). */
  const pickMention = (item: MentionSuggestion): void => {
    const caret = composer.pick(item)
    if (caret !== null) requestAnimationFrame(() => input.current?.setSelection?.(caret, caret))
  }
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={top}>
      <ChannelHeader name="Novo post" prefix="" subtitle={forumName} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {settings?.guidelines ? <Banner tone="info" message={settings.guidelines} /> : null}
        <Input label="Título" placeholder="Sobre o que é o post?" value={form.title} onChangeText={form.setTitle} maxLength={MAX_TOPIC_NAME} />
        <View style={styles.field}>
          <Text style={styles.label}>Mensagem</Text>
          <TextInput
            ref={input}
            accessibilityLabel="Mensagem"
            placeholder="Escreva a primeira mensagem do post"
            placeholderTextColor={colors.textFaint}
            value={composer.text}
            onChangeText={composer.change}
            onSelectionChange={(e) => composer.select(e.nativeEvent.selection.end)}
            multiline
            style={styles.message}
          />
          <MentionSuggestions items={composer.suggestions} onPick={pickMention} />
        </View>
        <ComposerAttachments drafts={attachments.drafts} onRemove={attachments.remove} />
        {attachments.errors.map((error) => (
          <Banner key={error} message={error} />
        ))}
        {form.canAttach ? <Button title="Anexar arquivo" variant="secondary" onPress={() => setPicking(true)} /> : null}
        <TagPicker settings={settings} chosen={form.tagIds} onToggle={form.toggleTag} />
      </ScrollView>
      <View style={styles.footer}>
        {form.error ? <Banner message={form.error} /> : null}
        <Button title="Publicar" onPress={() => void form.submit()} loading={form.sending} />
      </View>
      {picking ? <AttachMenu onPicked={attachments.addFiles} onClose={() => setPicking(false)} /> : null}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  body: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.lg, padding: spacing.lg },
  field: { gap: spacing.xs },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  message: { minHeight: 140, textAlignVertical: 'top', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, padding: spacing.md },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: { gap: spacing.sm, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle }
})
