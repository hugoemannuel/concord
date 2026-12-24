import CustomEmoji from '../../emojis/components/CustomEmoji'
import type { EmojiView } from '../lib/componentView'

/** Emoji de um botão ou item de lista (enfeite: o nome vem do rótulo). */
export default function ComponentEmojiMark({ emoji }: { emoji: EmojiView | null }): React.JSX.Element | null {
  if (!emoji) return null
  return (
    <span aria-hidden="true" className="shrink-0 leading-none">
      {emoji.custom ? <CustomEmoji id={emoji.custom.id} name={emoji.custom.name} size="inline" /> : emoji.text}
    </span>
  )
}
