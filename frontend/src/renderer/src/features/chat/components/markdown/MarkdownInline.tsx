import type { MentionEveryone, RoleMention } from '../../api/messages'
import { messageParts } from '../../lib/linkify'
import type { MentionLabels } from '../../lib/mentions'
import type { MdInline } from '../../lib/markdown/types'
import RichTextParts, { type EmojiSize } from './RichTextParts'
import SafeLink from './SafeLink'
import Spoiler from './Spoiler'

/** O que as folhas de texto precisam para virar links, emojis e menções. */
export interface RichTextOptions {
  everyone: MentionEveryone | null
  /** Cargos que a mensagem pingou (mention_roles). */
  mentionRoles?: readonly RoleMention[]
  mentionLabels?: MentionLabels
  emojiSize: EmojiSize
  /** Dentro do rótulo de um link: sem outro link nem menção clicável. */
  plain?: boolean
}

const STYLE_TAG = { bold: 'strong', italic: 'em', underline: 'u', strike: 's' } as const

function InlineNode({ node, opts }: { node: MdInline; opts: RichTextOptions }): React.JSX.Element {
  switch (node.type) {
    case 'text':
    case 'autolink':
      if (opts.plain) return <>{node.text}</>
      return (
        <RichTextParts
          parts={messageParts(node.text, opts.everyone, opts.mentionRoles)}
          mentionLabels={opts.mentionLabels}
          emojiSize={opts.emojiSize}
        />
      )
    case 'code':
      // Literal: nada de link, menção ou emoji dentro.
      return (
        <code className="rounded border border-subtle bg-tertiary px-1 py-0.5 font-mono text-[0.85em]">
          {node.text}
        </code>
      )
    case 'link':
      return (
        <SafeLink href={node.href}>
          <MarkdownInline nodes={node.children} opts={{ ...opts, plain: true }} />
        </SafeLink>
      )
    case 'spoiler':
      return (
        <Spoiler>
          <MarkdownInline nodes={node.children} opts={opts} />
        </Spoiler>
      )
    default: {
      const Tag = STYLE_TAG[node.type]
      return (
        <Tag>
          <MarkdownInline nodes={node.children} opts={opts} />
        </Tag>
      )
    }
  }
}

/** Trechos de um bloco: estilos aninhados em elementos React (nada de HTML cru). */
export default function MarkdownInline({
  nodes,
  opts
}: {
  nodes: MdInline[]
  opts: RichTextOptions
}): React.JSX.Element {
  return (
    <>
      {nodes.map((node, i) => (
        <InlineNode key={i} node={node} opts={opts} />
      ))}
    </>
  )
}
