import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import type { Attachment } from '../api/messages'
import { groupAttachments, isTextFile } from '../lib/attachments'
import { FileCard } from './attachments/FileCard'
import { ImageAttachments } from './attachments/ImageAttachments'
import { TextFilePreview } from './attachments/TextFilePreview'
import { AudioPlayer } from './AudioPlayer'
import { VideoAttachment } from './VideoAttachment'

/** Anexos de uma mensagem: imagens lado a lado; vídeos, áudios e arquivos um por linha (como no desktop). */
export function MessageAttachments({ attachments }: { attachments: Attachment[] }) {
  const { images, videos, audios, files } = groupAttachments(attachments)
  return (
    <View style={styles.list}>
      {images.length > 0 ? <ImageAttachments images={images} /> : null}
      {videos.map((a) => (
        <VideoAttachment key={a.id} attachment={a} />
      ))}
      {audios.map((a) => (
        <AudioPlayer key={a.id} attachment={a} />
      ))}
      {files.map((a) => (isTextFile(a) ? <TextFilePreview key={a.id} attachment={a} /> : <FileCard key={a.id} attachment={a} />))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { marginTop: spacing.xs, gap: spacing.sm }
})
