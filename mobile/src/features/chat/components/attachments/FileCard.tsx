import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import type { Attachment } from '../../api/messages'
import { useFileActions } from '../../hooks/useFileActions'
import { formatBytes } from '../../lib/attachments'
import { attachmentFile } from '../../lib/chatFiles'

/**
 * Cartão de um arquivo do chat (o FileCard do desktop): nome, tamanho e baixar. Tocar no nome abre o arquivo no
 * app do aparelho; `onOpen` troca isso (o texto abre na própria Salinha). `children`: a prévia, embaixo.
 */
export function FileCard({ attachment, onOpen, children }: { attachment: Attachment; onOpen?: () => void; children?: ReactNode }) {
  const { busy, run } = useFileActions(attachmentFile(attachment))
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Abrir ${attachment.filename}`}
          accessibilityState={{ busy: busy === 'open' }}
          onPress={onOpen ?? (() => run('open'))}
          style={styles.open}
        >
          {busy === 'open' ? <ActivityIndicator size="small" color={colors.textMuted} /> : <Ionicons name="document-outline" size={24} color={colors.textMuted} />}
          <View style={styles.texts}>
            <Text style={styles.name} numberOfLines={1} ellipsizeMode="middle">
              {attachment.filename}
            </Text>
            <Text style={styles.size}>{formatBytes(attachment.size_bytes)}</Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Baixar ${attachment.filename}`}
          accessibilityState={{ busy: busy === 'save' }}
          onPress={() => run('save')}
          style={({ pressed }) => [styles.download, pressed && styles.pressed]}
        >
          {busy === 'save' ? <ActivityIndicator size="small" color={colors.textMuted} /> : <Ionicons name="download-outline" size={22} color={colors.interactiveNormal} />}
        </Pressable>
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 432, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05), overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.xs },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH + spacing.lg, padding: spacing.md },
  texts: { flex: 1 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '500' },
  size: { color: colors.textFaint, fontSize: fontSize.xs },
  download: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: colors.bgAccent }
})
