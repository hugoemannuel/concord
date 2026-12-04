import { useState } from 'react'
import { Platform, StyleSheet, Text, type TextStyle } from 'react-native'
import { colors } from '../../../../shared/theme/tokens'
import type { MdInline } from '../../lib/markdown/types'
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

function InlineNode({ node, opts }: { node: MdInline; opts: RichTextOptions }) {
  switch (node.type) {
    case 'text':
    case 'autolink':
      return <RichTextParts text={node.text} opts={opts} />
    case 'code':
      // Literal: nada de link, menção ou emoji dentro.
      return <Text style={styles.code}>{node.text}</Text>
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

const styles = StyleSheet.create({
  code: { fontFamily: MONO, fontSize: 14, color: colors.textNormal, backgroundColor: colors.bgTertiary },
  // Fechado: fundo e letra da mesma cor (o texto continua lá, para o tamanho da linha não pular ao abrir).
  spoiler: { backgroundColor: '#3b3b41', color: '#3b3b41' },
  spoilerShown: { backgroundColor: 'rgba(255,255,255,0.1)' }
})
