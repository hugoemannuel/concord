import { useState } from 'react'
import { Platform, StyleSheet, Text, type TextStyle } from 'react-native'
import { colors, isLightTheme, veil } from '../../../../shared/theme/tokens'
import type { MdInline } from '../../lib/markdown/types'
import { LinkText } from './LinkText'
import { RichTextParts } from './RichTextParts'
import { SpoilerHidden, useSpoilerHidden, type RichTextOptions } from './richTextOptions'

export const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' })

const STYLE: Record<'bold' | 'italic' | 'underline' | 'strike', TextStyle> = {
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  underline: { textDecorationLine: 'underline' },
  strike: { textDecorationLine: 'line-through' }
}

/** ||spoiler||: escondido até tocar, como no desktop; aberto, fica com o fundo leve. */
function Spoiler({ nodes, opts }: { nodes: MdInline[]; opts: RichTextOptions }) {
  const [shown, setShown] = useState(false)
  const parentHidden = useSpoilerHidden()
  if (shown) {
    return (
      <Text style={styles.spoilerShown}>
        <MarkdownInline nodes={nodes} opts={opts} />
      </Text>
    )
  }
  return (
    <SpoilerHidden.Provider value>
      <Text
        accessibilityRole="button"
        accessibilityLabel="Spoiler, toque para mostrar"
        onPress={parentHidden ? undefined : () => setShown(true)}
        style={styles.spoiler}
      >
        <MarkdownInline nodes={nodes} opts={opts} />
      </Text>
    </SpoilerHidden.Provider>
  )
}

/** `[rótulo](endereço)`: um link só, sem outro dentro; em spoiler fechado, só o texto escondido. */
function LabeledLink({ href, nodes, opts }: { href: string; nodes: MdInline[]; opts: RichTextOptions }) {
  const label = <MarkdownInline nodes={nodes} opts={{ ...opts, plain: true }} />
  return useSpoilerHidden() ? label : <LinkText href={href}>{label}</LinkText>
}

function InlineNode({ node, opts }: { node: MdInline; opts: RichTextOptions }) {
  switch (node.type) {
    case 'text':
    case 'autolink':
      return opts.plain ? <>{node.text}</> : <RichTextParts text={node.text} opts={opts} />
    case 'code':
      // Literal: nada de link, menção ou emoji dentro.
      return <Text style={styles.code}>{node.text}</Text>
    case 'link':
      return <LabeledLink href={node.href} nodes={node.children} opts={opts} />
    case 'spoiler':
      return <Spoiler nodes={node.children} opts={opts} />
    default:
      return (
        <Text style={STYLE[node.type]}>
          <MarkdownInline nodes={node.children} opts={opts} />
        </Text>
      )
  }
}

/** Trechos de um bloco: estilos aninhados em <Text> (o mesmo leitor do desktop). */
export function MarkdownInline({ nodes, opts }: { nodes: MdInline[]; opts: RichTextOptions }) {
  return (
    <>
      {nodes.map((node, i) => (
        <InlineNode key={i} node={node} opts={opts} />
      ))}
    </>
  )
}

const SPOILER = isLightTheme ? '#c9cad1' : '#3b3b41'

const styles = StyleSheet.create({
  code: { fontFamily: MONO, fontSize: 14, color: colors.textNormal, backgroundColor: colors.bgTertiary },
  // Fechado: fundo e letra da mesma cor (o texto continua lá, para o tamanho da linha não pular ao abrir).
  spoiler: { backgroundColor: SPOILER, color: SPOILER },
  spoilerShown: { backgroundColor: veil(0.1) }
})
