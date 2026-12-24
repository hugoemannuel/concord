import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { TAG_BADGES, TagBadgeIcon } from '../../../shared/ui/icons/serverTagBadges'
import { Input } from '../../../shared/ui/Input'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { UnsavedBar } from '../../../shared/ui/UnsavedBar'
import { useAuthStore } from '../../auth/store/authStore'
import { ColorField } from '../../settings/components/profile/controls'
import type { TagEdit } from '../api/serverProfile'
import { useProfileDraft } from '../hooks/useProfileDraft'
import { cleanTagName, DEFAULT_TAG, MAX_TAG_NAME, TAG_COLORS, tagProblem, tagRenameWarning } from '../lib/tagRules'
import { ServerTagPreview } from './ServerTagChip'

function BadgePicker({ tag, onChange }: { tag: TagEdit; onChange: (badge: string) => void }) {
  return (
    <View accessibilityLabel="Emblema" style={styles.grid}>
      {TAG_BADGES.map((badge) => (
        <Pressable key={badge.id} accessibilityRole="button" accessibilityLabel={badge.label} accessibilityState={{ selected: tag.badge === badge.id }} onPress={() => onChange(badge.id)} style={[styles.pick, tag.badge === badge.id && styles.picked]}>
          <TagBadgeIcon badge={badge.id} color={tag.color} size={24} />
        </Pressable>
      ))}
    </View>
  )
}

function ColorPicker({ tag, onChange }: { tag: TagEdit; onChange: (color: string) => void }) {
  return (
    <>
      <View accessibilityLabel="Cor" style={styles.grid}>
        {TAG_COLORS.map((color) => (
          <Pressable key={color} accessibilityRole="button" accessibilityLabel={`Cor ${color}`} accessibilityState={{ selected: tag.color === color }} onPress={() => onChange(color)} style={[styles.pick, { backgroundColor: color }, tag.color === color && styles.picked]}>
            {tag.color === color ? <Ionicons name="checkmark" size={18} color="#000000" /> : null}
          </Pressable>
        ))}
      </View>
      <ColorField label="Outra cor" value={tag.color} onChange={onChange} />
    </>
  )
}

/** Uma mensagem de exemplo, como a tag aparece no chat. */
function TagPreviewCard({ tag }: { tag: TagEdit }) {
  const user = useAuthStore((s) => s.user)
  const name = user?.display_name || user?.username || 'Você'
  return (
    <View style={styles.preview}>
      <Avatar name={name} uri={user?.avatar_url} size={40} />
      <View style={styles.previewTexts}>
        <View style={styles.previewName}>
          <Text numberOfLines={1} style={styles.name}>
            {name}
          </Text>
          {tag.name ? <ServerTagPreview tag={tag} /> : <Text style={styles.muted}>sem tag</Text>}
        </View>
        <Text style={styles.text}>Olha a tag do servidor!</Text>
      </View>
    </View>
  )
}

/** Seção "Tag do servidor": nome, emblema e cor, com a prévia no chat. */
export function TagSection({ serverId }: { serverId: string }) {
  const form = useProfileDraft(serverId)
  const { draft, card } = form
  if (!draft || !card?.profile) return <ActivityIndicator color={colors.textMuted} />
  const { tag } = draft
  const saved = card.profile.tag
  const setTag = (next: Partial<TagEdit>): void => form.change({ tag: { ...tag, ...next } })
  const save = async (): Promise<void> => {
    if (await form.save()) showToast('Tag atualizada!')
  }
  return (
    <View style={styles.section}>
      <SettingsBlock title="Como aparece nas mensagens">
        <TagPreviewCard tag={tag} />
      </SettingsBlock>
      <Text style={styles.text}>Os membros podem mostrar esta tag ao lado do nome, em qualquer lugar, escolhendo em Perfis, nas Configurações. Quem clica nela vê o cartão do servidor.</Text>
      {card.profile.private ? <Text style={styles.note}>O perfil do servidor está privado: quem está fora e clica na tag vê apenas “Servidor privado”.</Text> : null}
      <SettingsBlock title="Nome" hint={`Até ${MAX_TAG_NAME} caracteres, só letras e números.`}>
        <Input label="Nome da tag" value={tag.name} placeholder="TAG" autoCorrect={false} maxLength={MAX_TAG_NAME} onChangeText={(name) => setTag({ name: cleanTagName(name) })} />
        {saved && tag.name ? <Button title="Remover tag" variant="secondary" onPress={() => form.change({ tag: { ...DEFAULT_TAG, name: '' } })} /> : null}
        {tagRenameWarning(saved, tag) ? (
          <Text accessibilityRole="alert" style={[styles.note, styles.warning]}>
            Ao mudar o nome ou remover a tag, ela sai do perfil de todos os membros e cada um precisa aplicar de novo. Isso evita abusos.
          </Text>
        ) : null}
      </SettingsBlock>
      <SettingsBlock title="Emblema" hint="Mudar só o emblema não tira a tag dos membros.">
        <BadgePicker tag={tag} onChange={(badge) => setTag({ badge })} />
      </SettingsBlock>
      <SettingsBlock title="Cor" hint="Mudar só a cor também não.">
        <ColorPicker tag={tag} onChange={(color) => setTag({ color })} />
      </SettingsBlock>
      {form.dirty ? <UnsavedBar saving={form.saving} problem={tagProblem(tag)} onReset={form.reset} onSave={() => void save()} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pick: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  picked: { borderWidth: 2, borderColor: colors.textStrong },
  preview: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgFloating },
  previewTexts: { flex: 1, minWidth: 0, gap: 2 },
  previewName: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs },
  note: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, color: colors.textNormal, fontSize: fontSize.sm },
  warning: { borderColor: colors.textWarning }
})
