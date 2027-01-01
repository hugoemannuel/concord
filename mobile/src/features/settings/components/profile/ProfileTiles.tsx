import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import type { ProfileImageKind } from '../../../profile/api/profileImages'

interface MediaTilesProps {
  user: { display_name: string; username: string; avatar_url?: string | null; banner_url?: string | null; banner_color?: string | null }
  busy: boolean
  onPick: (kind: ProfileImageKind) => void
  onRemove: (kind: ProfileImageKind) => void
  /** Num servidor: só a foto enviada para ele volta ao padrão (a herdada não se remove daqui). */
  removable?: Record<ProfileImageKind, boolean>
}

/** Avatar e banner lado a lado: tocar abre o seletor de imagem; "Remover" só aparece quando há imagem. */
export function MediaTiles({ user, busy, onPick, onRemove, removable }: MediaTilesProps) {
  return (
    <View style={styles.tileGroup}>
      <Text style={styles.tileTitle}>Avatar e banner</Text>
      <View style={styles.media}>
        <Pressable accessibilityRole="button" accessibilityLabel="Alterar avatar" disabled={busy} onPress={() => onPick('avatar')} style={styles.avatarTile}>
          <Avatar name={user.display_name || user.username} uri={user.avatar_url} size={56} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Alterar banner" disabled={busy} onPress={() => onPick('banner')} style={[styles.bannerTile, { backgroundColor: user.banner_color ?? colors.brand }]}>
          <Text style={styles.bannerText}>Alterar banner</Text>
        </Pressable>
      </View>
      <View style={styles.removeRow}>
        {(['avatar', 'banner'] as const).map((kind) =>
          (removable ? removable[kind] : user[`${kind}_url`]) ? (
            <Pressable key={kind} accessibilityRole="button" accessibilityLabel={removable ? `Voltar ${kind} ao padrão` : `Remover ${kind}`} disabled={busy} onPress={() => onRemove(kind)} style={styles.remove}>
              <Text style={styles.removeText}>{removable ? `Voltar ${kind} ao padrão` : `Remover ${kind}`}</Text>
            </Pressable>
          ) : null
        )}
      </View>
    </View>
  )
}

interface TileProps {
  title: string
  value: string | null
  empty?: string
  onPress: () => void
  label: string
  /** Ao lado do título (num servidor: "Herdado" ou "Voltar ao padrão"). */
  aside?: ReactNode
  /** Como fica (o nome com o estilo), em cima do valor, que vira o resumo. */
  preview?: ReactNode
}

export function Tile({ title, value, empty, onPress, label, aside, preview }: TileProps) {
  return (
    <View style={styles.tileGroup}>
      <View style={styles.titleRow}>
        <Text style={styles.tileTitle}>{title}</Text>
        {aside}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.tile}>
        <View style={styles.tileBody}>
          {preview}
          <Text style={[styles.tileText, !value && styles.tileEmpty, preview ? styles.tileSummary : null]} numberOfLines={2}>
            {value ?? empty ?? ''}
          </Text>
        </View>
        <Ionicons name="pencil" size={16} color={colors.textMuted} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  tileGroup: { gap: spacing.xs },
  tileTitle: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  tile: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  tileBody: { flex: 1, minWidth: 0, paddingVertical: spacing.xs },
  tileText: { color: colors.textStrong, fontSize: fontSize.md },
  tileSummary: { color: colors.textMuted, fontSize: fontSize.xs },
  tileEmpty: { color: colors.textFaint },
  media: { flexDirection: 'row', gap: spacing.sm },
  avatarTile: { width: 80, height: 80, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  bannerTile: { flex: 1, height: 80, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  bannerText: { color: colors.white, fontSize: fontSize.sm, fontWeight: '600', backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  removeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  remove: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  removeText: { color: colors.textLink, fontSize: fontSize.sm }
})
