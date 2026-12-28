import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../../shared/theme/tokens'
import type { Attachment } from '../../api/messages'
import { useTextFile } from '../../hooks/useTextFile'
import { PREVIEW_BYTES, PREVIEW_FAILED, hasMoreText, previewBox } from '../../lib/textFile'
import { FileCard } from './FileCard'
import { TextFileSheet } from './TextFileSheet'

const LINE_HEIGHT = 18

/** O começo do texto, cru, num espaço que já existia antes de ele chegar: tocar abre o arquivo inteiro. */
function TextPreviewBody({ attachment, text, notice, onOpen }: { attachment: Attachment; text: string | null; notice: string; onOpen: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const box = previewBox(attachment.size_bytes)
  return (
    <View style={styles.body}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ler ${attachment.filename}`} onPress={onOpen} style={[styles.box, !expanded && { height: box.lines * LINE_HEIGHT + 2 * spacing.md }]}>
        <Text style={text === null ? styles.notice : styles.text} numberOfLines={expanded ? undefined : box.lines}>
          {text ?? notice}
        </Text>
      </Pressable>
      {box.more ? (
        <View style={styles.more}>
          {text !== null && hasMoreText(text) ? (
            <Pressable accessibilityRole="button" onPress={() => setExpanded((v) => !v)} style={styles.toggle}>
              <Text style={styles.toggleText}>{expanded ? 'Mostrar menos' : 'Mostrar mais'}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

/** Arquivo de texto: o cartão com o começo do conteúdo (o TextFilePreview do desktop). */
export function TextFilePreview({ attachment }: { attachment: Attachment }) {
  const { text, failed } = useTextFile(attachment.id, PREVIEW_BYTES)
  const [open, setOpen] = useState(false)
  return (
    <>
      <FileCard attachment={attachment} onOpen={() => setOpen(true)}>
        <TextPreviewBody attachment={attachment} text={text} notice={failed ? PREVIEW_FAILED : 'Carregando…'} onOpen={() => setOpen(true)} />
      </FileCard>
      {open ? <TextFileSheet attachment={attachment} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  body: { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  box: { padding: spacing.md, overflow: 'hidden' },
  notice: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: LINE_HEIGHT },
  text: { color: colors.textNormal, fontSize: fontSize.xs, lineHeight: LINE_HEIGHT, fontFamily: 'monospace' },
  more: { minHeight: MIN_TOUCH },
  toggle: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.md },
  toggleText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' }
})
