import { useMemo } from 'react'
import MarkdownBlocks from '../../chat/components/markdown/MarkdownBlocks'
import type { RichTextOptions } from '../../chat/components/markdown/MarkdownInline'
import { parseBlocks } from '../../chat/lib/markdown/parseBlocks'

/** Embed nunca pinga: @all e cargo ficam como texto. */
const OPTIONS: RichTextOptions = { everyone: null, emojiSize: 'inline' }

/** Texto de um embed: o mesmo Markdown do chat, mais o `[rótulo](link)`. */
export default function EmbedText({
  text,
  className = 'text-normal'
}: {
  text: string
  className?: string
}): React.JSX.Element {
  const blocks = useMemo(() => parseBlocks(text, { links: true }), [text])
  return (
    <div className={`min-w-0 cursor-text select-text break-words text-ds-sm ${className}`}>
      <MarkdownBlocks blocks={blocks} opts={OPTIONS} />
    </div>
  )
}
