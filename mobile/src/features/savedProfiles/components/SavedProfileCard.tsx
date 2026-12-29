import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { IconButton } from '../../../shared/ui/IconButton'
import { StyledName } from '../../profile/components/name/StyledName'
import type { SavedProfile } from '../lib/savedProfiles'

interface SavedProfileCardProps {
  item: SavedProfile
  current: boolean
  busy: boolean
  onApply: () => void
  onRename: () => void
  onUpdate: () => void
  onDelete: () => void
}

/** Um perfil salvo: tocar aplica; o que está em uso aparece marcado e já é igual ao de agora (nada a atualizar). */
export function SavedProfileCard({ item, current, busy, onApply, onRename, onUpdate, onDelete }: SavedProfileCardProps) {
  const banner = mediaSrc(item.banner_url, { animate: false })
  const locked = busy || current
  return (
    <View style={[styles.card, current && styles.current]}>
      <View style={[styles.banner, { backgroundColor: item.fields.banner_color ?? colors.brand }]}>{banner ? <Image source={{ uri: banner }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}</View>
      <Pressable accessibilityRole="button" accessibilityLabel={current ? `${item.name} (em uso)` : `Usar o perfil ${item.name}`} accessibilityState={{ disabled: locked }} disabled={locked} onPress={onApply} style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
        <Avatar name={item.fields.display_name} uri={item.avatar_url} size={40} decorationUrl={item.avatar_decoration_url} />
        <View style={styles.texts}>
          <Text numberOfLines={1} style={styles.name}>
            {item.name}
          </Text>
          <StyledName name={item.fields.display_name} nameStyle={item.fields.name_style} style={styles.shown} />
        </View>
        {current ? <Text style={styles.chip}>Em uso</Text> : null}
      </Pressable>
      {busy ? null : (
        <View style={styles.actions}>
          {current ? null : <IconButton icon="refresh" label={`Atualizar ${item.name} com o perfil atual`} onPress={onUpdate} />}
          <IconButton icon="pencil-outline" label={`Renomear ${item.name}`} onPress={onRename} />
          <IconButton icon="trash-outline" label={`Excluir ${item.name}`} danger onPress={onDelete} />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface, overflow: 'hidden' },
  current: { borderColor: colors.textStrong },
  banner: { height: 24 },
  main: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  shown: { color: colors.textMuted, fontSize: fontSize.xs },
  chip: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgAccent, color: colors.textStrong, fontSize: fontSize.xs, fontWeight: '600' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.xs },
  pressed: { opacity: 0.75 }
})
