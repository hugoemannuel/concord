import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../../shared/lib/copyText'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { Attachment } from '../../api/messages'
import { useFileActions } from '../../hooks/useFileActions'
import { useTextFile } from '../../hooks/useTextFile'
import { attachmentFile } from '../../lib/chatFiles'
import { PREVIEW_FAILED, VIEWER_BYTES, viewerTruncated } from '../../lib/textFile'

function SheetText({ text, failed, truncated }: { text: string | null; failed: boolean; truncated: boolean }) {
  if (failed) return <Text style={styles.failed}>{PREVIEW_FAILED}</Text>
  if (text === null) return <ActivityIndicator accessibilityLabel="Carregando…" color={colors.textMuted} />
  return (
    <Text selectable style={styles.text}>
      {truncated ? `${text}\n…` : text}
    </Text>
  )
}

/** O arquivo de texto inteiro (até 1 MB), com copiar e baixar (o TextFileViewer do desktop). */
export function TextFileSheet({ attachment, onClose }: { attachment: Attachment; onClose: () => void }) {
  const { text, failed } = useTextFile(attachment.id, VIEWER_BYTES)
  const { busy, run } = useFileActions(attachmentFile(attachment))
  return (
    <ModalSheet title={attachment.filename} onClose={onClose}>
      <View style={styles.actions}>
        <Button title="Copiar" variant="secondary" disabled={text === null} onPress={() => void copyText(text ?? '', 'Texto copiado.')} />
        <Button title="Baixar" loading={busy === 'save'} onPress={() => run('save')} />
      </View>
      <SheetText text={text} failed={failed} truncated={viewerTruncated(attachment.size_bytes)} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { padding: spacing.md, borderRadius: radius.md, backgroundColor: veil(0.05), color: colors.textNormal, fontSize: fontSize.xs, fontFamily: 'monospace' },
  failed: { color: colors.textMuted, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }
})
