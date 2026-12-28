import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { radius, spacing, veil } from '../../../../shared/theme/tokens'
import type { Attachment } from '../../api/messages'
import { useMediaSrc } from '../../hooks/useMediaSrc'
import { fitMedia } from '../../lib/attachments'
import { MediaLightbox } from '../MediaLightbox'
import { MediaImage } from './MediaImage'

// No celular a caixa nunca passa da largura útil da conversa.
const PHONE_MAX = { width: 280, height: 300 }

/** Imagem/foto animada: caixa já no tamanho final; toque abre em tela cheia. */
function ImageAttachment({ attachment }: { attachment: Attachment }) {
  const { src, onError, failed, retry } = useMediaSrc(attachment.id, true)
  const [open, setOpen] = useState(false)
  return (
    <>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={attachment.filename}
        onPress={() => src && !failed && setOpen(true)}
        style={[styles.media, fitMedia(attachment.width, attachment.height, PHONE_MAX)]}
      >
        <MediaImage src={src} failed={failed} failedText="Não foi possível carregar a imagem." testID="anexo-imagem" onError={onError} onRetry={retry} />
      </Pressable>
      {open && src ? <MediaLightbox src={src} label={attachment.filename} width={attachment.width} height={attachment.height} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

/** As imagens da mensagem, lado a lado. */
export function ImageAttachments({ images }: { images: Attachment[] }) {
  return (
    <View style={styles.row}>
      {images.map((a) => (
        <ImageAttachment key={a.id} attachment={a} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  media: { maxWidth: '100%', borderRadius: radius.md, overflow: 'hidden', backgroundColor: veil(0.05), alignItems: 'center', justifyContent: 'center' }
})
