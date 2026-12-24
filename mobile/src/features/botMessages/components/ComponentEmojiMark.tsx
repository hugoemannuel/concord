import { useEffect } from 'react'
import { Image, StyleSheet, Text } from 'react-native'
import { fontSize } from '../../../shared/theme/tokens'
import { useEmojiImage } from '../../chat/components/MessageText'
import { requestEmojiOrigin, useEmojiOrigins } from '../../chat/store/emojiOrigins'
import type { EmojiView } from '../lib/componentView'

/** Emoji de servidor: só a imagem (o toque é do botão). Apagado ou sem acesso, não aparece. */
function CustomMark({ id }: { id: string }) {
  const entry = useEmojiOrigins((s) => s.byId[id])
  useEffect(() => requestEmojiOrigin(id), [id])
  const src = useEmojiImage(id, Boolean(entry && !entry.deleted))
  return src ? <Image source={{ uri: src }} style={styles.image} /> : null
}

/** Emoji de um botão ou item de lista (enfeite: o nome vem do rótulo). */
export function ComponentEmojiMark({ emoji }: { emoji: EmojiView | null }) {
  if (!emoji) return null
  return emoji.custom ? <CustomMark id={emoji.custom.id} /> : <Text style={styles.text}>{emoji.text}</Text>
}

const styles = StyleSheet.create({ image: { width: 20, height: 20 }, text: { fontSize: fontSize.md } })
