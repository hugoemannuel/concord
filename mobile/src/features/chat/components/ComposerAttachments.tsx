import { Ionicons } from '@expo/vector-icons'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, darkColors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { AttachmentKind } from '../api/messages'
import { EditablePreview } from '../../imageEditor/components/EditablePreview'
import { formatBytes, type DraftAttachment, type ReplaceDraft } from '../lib/attachments'

/** Ligar a visualização única do único anexo (só aparece quando a sala e o anexo permitem). */
export interface ViewOnceControl {
  on: boolean
  onToggle: () => void
}

type IconName = keyof typeof Ionicons.glyphMap

const KIND_ICON: Record<Exclude<AttachmentKind, 'image'>, IconName> = { video: 'videocam', audio: 'musical-notes', file: 'document-text' }

/** Botão redondo no canto do cartão: o desenho é pequeno, o toque tem 44. */
function CornerButton({ icon, active, side, ...a11y }: { icon: IconName; active?: boolean; side: 'left' | 'right' } & Omit<React.ComponentProps<typeof Pressable>, 'style' | 'children'>) {
  return (
    <Pressable {...a11y} style={[styles.corner, side === 'left' ? styles.left : styles.right]}>
      <View style={[styles.cornerDot, active && styles.cornerOn]}>
        <Ionicons name={icon} size={16} color={darkColors.textStrong} />
      </View>
    </Pressable>
  )
}

function Preview({ draft }: { draft: DraftAttachment }) {
  return (
    <View style={styles.preview}>
      {draft.kind === 'image' ? (
        <Image source={{ uri: draft.file.uri }} style={styles.fill} resizeMode="cover" />
      ) : (
        <Ionicons name={KIND_ICON[draft.kind]} size={28} color={colors.textMuted} />
      )}
    </View>
  )
}

/** A miniatura; a da foto abre o editor. */
function DraftPreview({ draft, onReplace }: { draft: DraftAttachment; onReplace?: ReplaceDraft }) {
  const preview = <Preview draft={draft} />
  if (!onReplace || draft.kind !== 'image') return preview
  return (
    <EditablePreview draft={draft} onReplace={onReplace}>
      {preview}
    </EditablePreview>
  )
}

const percentOf = (draft: DraftAttachment): number => Math.round(draft.progress * 100)

/** "80 MB"; subindo, "40% de 80 MB" (arquivo grande demora: a barra sozinha parece parada). */
const sizeLabel = (draft: DraftAttachment): string => (draft.status === 'uploading' ? `${percentOf(draft)}% de ${formatBytes(draft.file.size)}` : formatBytes(draft.file.size))

function UploadState({ draft, onRetry }: { draft: DraftAttachment; onRetry?: (draft: DraftAttachment) => void }) {
  if (draft.status === 'uploading') {
    const percent = percentOf(draft)
    return (
      <View accessible accessibilityRole="progressbar" accessibilityLabel={`Enviando ${draft.file.name}`} accessibilityValue={{ min: 0, max: 100, now: percent }} style={styles.bar}>
        <View style={[styles.barFill, { width: `${percent}%` }]} />
      </View>
    )
  }
  if (draft.status !== 'error') return null
  return (
    <>
      <Text style={styles.error}>{draft.error}</Text>
      {onRetry ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Tentar de novo ${draft.file.name}`} onPress={() => onRetry(draft)} style={styles.retry}>
          <Text style={styles.retryText}>Tentar de novo</Text>
        </Pressable>
      ) : null}
    </>
  )
}

interface ComposerAttachmentsProps {
  drafts: DraftAttachment[]
  /** Tira o anexo; subindo, cancela. */
  onRemove: (localId: string) => void
  onRetry?: (draft: DraftAttachment) => void
  /** Liga o "Editar foto" ao tocar na miniatura. */
  onReplace?: ReplaceDraft
  viewOnce?: ViewOnceControl | null
}

/** Fileira de anexos acima do campo de texto, com progresso, erro e cancelar (igual ao desktop). */
export function ComposerAttachments({ drafts, onRemove, onRetry, onReplace, viewOnce }: ComposerAttachmentsProps) {
  if (drafts.length === 0) return null
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.row} keyboardShouldPersistTaps="handled">
      {drafts.map((d) => (
        <View key={d.localId} style={[styles.card, d.status === 'error' && styles.cardError]}>
          <DraftPreview draft={d} onReplace={onReplace} />
          <Text style={styles.name} numberOfLines={1}>
            {d.file.name}
          </Text>
          <Text style={styles.size}>{sizeLabel(d)}</Text>
          <UploadState draft={d} onRetry={onRetry} />
          {viewOnce?.on ? (
            <View style={styles.badge}>
              <Ionicons name="eye" size={12} color={colors.textBrand} />
              <Text style={styles.badgeText}>Visualização única</Text>
            </View>
          ) : null}
          {viewOnce ? (
            <CornerButton side="left" icon={viewOnce.on ? 'eye' : 'eye-outline'} active={viewOnce.on} accessibilityRole="switch" accessibilityLabel="Visualização única" accessibilityState={{ checked: viewOnce.on }} onPress={viewOnce.onToggle} />
          ) : null}
          <CornerButton side="right" icon="close" accessibilityRole="button" accessibilityLabel={`${d.status === 'uploading' ? 'Cancelar envio de' : 'Remover anexo'} ${d.file.name}`} onPress={() => onRemove(d.localId)} />
        </View>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { gap: spacing.sm, paddingBottom: spacing.xs },
  card: { width: 148, gap: 2, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput },
  cardError: { borderColor: colors.red },
  preview: { height: 72, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: radius.sm, backgroundColor: veil(0.05) },
  fill: { width: '100%', height: '100%' },
  name: { color: colors.textNormal, fontSize: fontSize.xs },
  size: { color: colors.textFaint, fontSize: fontSize.xs },
  bar: { height: 4, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: veil(0.1) },
  barFill: { height: '100%', backgroundColor: colors.brand },
  error: { color: colors.textDanger, fontSize: fontSize.xs },
  retry: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  retryText: { color: colors.textLink, fontSize: fontSize.sm, fontWeight: '600' },
  corner: { position: 'absolute', top: 0, width: MIN_TOUCH, height: MIN_TOUCH, padding: spacing.xs },
  left: { left: 0, alignItems: 'flex-start' },
  right: { right: 0, alignItems: 'flex-end' },
  cornerDot: { width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.7)' },
  cornerOn: { backgroundColor: colors.brand },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  badgeText: { flexShrink: 1, color: colors.textBrand, fontSize: fontSize.xs, fontWeight: '600' }
})
