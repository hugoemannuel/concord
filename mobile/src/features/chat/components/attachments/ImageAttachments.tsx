import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { radius, spacing, veil } from '../../../../shared/theme/tokens'
import type { Attachment } from '../../api/messages'
import { useMediaSrc } from '../../hooks/useMediaSrc'
import { fitMedia } from '../../lib/attachments'
import { attachmentFile } from '../../lib/chatFiles'
import { MediaLightbox } from '../MediaLightbox'
import { MediaImage } from './MediaImage'

// No celular a caixa nunca passa da largura útil da conversa.
const PHONE_MAX = { width: 280, height: 300 }

/** Imagem/foto animada: caixa já no tamanho final; toque abre em tela cheia. */
function ImageAttachment({ attachment, onOpen }: { attachment: Attachment; onOpen: () => void }) {
  const { src, onError, failed, retry } = useMediaSrc(attachment.id, true, attachment.url)
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={attachment.filename}
      onPress={() => src && !failed && onOpen()}
      style={[styles.media, fitMedia(attachment.width, attachment.height, PHONE_MAX)]}
    >
      <MediaImage src={src} failed={failed} failedText="Não foi possível carregar a imagem." testID="anexo-imagem" onError={onError} onRetry={retry} />
    </Pressable>
  )
}

/** As imagens da mensagem, lado a lado; em tela cheia dá para passar de uma para a outra. */
export function ImageAttachments({ images }: { images: Attachment[] }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <View style={styles.row}>
      {images.map((a, i) => (
        <ImageAttachment key={a.id} attachment={a} onOpen={() => setOpen(i)} />
      ))}
      {open !== null ? <MediaLightbox images={images.map((a) => ({ file: attachmentFile(a), width: a.width, height: a.height }))} initialIndex={open} onClose={() => setOpen(null)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  media: { maxWidth: '100%', borderRadius: radius.md, overflow: 'hidden', backgroundColor: veil(0.05), alignItems: 'center', justifyContent: 'center' }
})
