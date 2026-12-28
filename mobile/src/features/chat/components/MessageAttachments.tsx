import { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { Attachment } from '../api/messages'
import { useMediaSrc } from '../hooks/useMediaSrc'
import { fitMedia, splitAttachments } from '../lib/attachments'
import { AudioPlayer } from './AudioPlayer'
import { MediaLightbox } from './MediaLightbox'
import { VideoAttachment } from './VideoAttachment'

// No celular a caixa nunca passa da largura útil da conversa.
const PHONE_MAX = { width: 280, height: 300 }

/** Imagem/foto animada: caixa já no tamanho final; toque abre em tela cheia. */
function ImageAttachment({ attachment }: { attachment: Attachment }) {
  const { src, onError, failed } = useMediaSrc(attachment.id, true, attachment.url)
  const [open, setOpen] = useState(false)
  const box = fitMedia(attachment.width, attachment.height, PHONE_MAX)
  return (
    <>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={attachment.filename}
        onPress={() => src && !failed && setOpen(true)}
        style={[styles.media, box]}
      >
        {failed ? (
          <Text style={styles.failed}>Não foi possível carregar a imagem.</Text>
        ) : src ? (
          <Image testID="anexo-imagem" source={{ uri: src }} style={styles.fill} resizeMode="cover" onError={onError} />
        ) : null}
      </Pressable>
      {open && src ? (
        <MediaLightbox
          src={src}
          label={attachment.filename}
          width={attachment.width}
          height={attachment.height}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}

/** Anexos de uma mensagem: imagens lado a lado, vídeos um por linha e áudios no tocador (como no desktop). */
export function MessageAttachments({ attachments }: { attachments: Attachment[] }) {
  const { visual, audios } = splitAttachments(attachments)
  const images = visual.filter((a) => a.kind === 'image')
  const videos = visual.filter((a) => a.kind === 'video')
  return (
    <View style={styles.list}>
      {images.length > 0 ? (
        <View style={styles.row}>
          {images.map((a) => (
            <ImageAttachment key={a.id} attachment={a} />
          ))}
        </View>
      ) : null}
      {videos.map((a) => (
        <VideoAttachment key={a.id} attachment={a} />
      ))}
      {audios.map((a) => (
        <AudioPlayer key={a.id} attachment={a} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { marginTop: spacing.xs, gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  media: { maxWidth: '100%', borderRadius: radius.md, overflow: 'hidden', backgroundColor: veil(0.05), alignItems: 'center', justifyContent: 'center' },
  fill: { width: '100%', height: '100%' },
  failed: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center', padding: spacing.sm }
})
