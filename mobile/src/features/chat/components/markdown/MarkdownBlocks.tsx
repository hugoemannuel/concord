import type { ReactNode } from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import type { MdBlock, MdList, MdListItem } from '../../lib/markdown/types'
import { CodeBlock } from './CodeBlock'
import { MarkdownInline } from './MarkdownInline'
import type { RichTextOptions } from './richTextOptions'

const HEADING = { 1: fontSize.xl, 2: fontSize.lg, 3: 18 } as const

/** Coluna do marcador: 24 dp, como no desktop, ou o que o maior número da lista pede. */
const MARKER_WIDTH = 24
/** Largura de um algarismo e a do ponto com o respiro até o texto, na fonte de tamanho normal. */
const DIGIT_WIDTH = 9
const DOT_AND_GAP = 11

/** Largura mínima do marcador: a mesma em todos os itens, para os textos começarem na mesma coluna. */
function markerWidth(list: MdList, fontScale: number): number {
  if (!list.ordered) return MARKER_WIDTH
  const digits = String(list.start + list.items.length - 1).length
  return Math.max(MARKER_WIDTH, (digits * DIGIT_WIDTH + DOT_AND_GAP) * fontScale)
}

function ListItem({ item, marker, minWidth, opts }: { item: MdListItem; marker: string; minWidth: number; opts: RichTextOptions }) {
  return (
    <View style={styles.item}>
      <Text numberOfLines={1} style={[styles.text, opts.textStyle, styles.marker, { minWidth }]}>
        {marker}
      </Text>
      <View style={styles.flex}>
        {item.children.length ? (
          <Text style={[styles.text, opts.textStyle]}>
            <MarkdownInline nodes={item.children} opts={opts} />
          </Text>
        ) : null}
        {item.code?.map((code, i) => <CodeBlock key={i} text={code.text} />)}
        {item.nested ? <ListBlock list={item.nested} opts={opts} nested /> : null}
      </View>
    </View>
  )
}

function ListBlock({ list, opts, nested = false }: { list: MdList; opts: RichTextOptions; nested?: boolean }) {
  const minWidth = markerWidth(list, useWindowDimensions().fontScale)
  const bullet = nested ? '◦' : '•'
  return (
    <View>
      {list.items.map((item, i) => (
        <ListItem key={i} item={item} marker={list.ordered ? `${list.start + i}.` : bullet} minWidth={minWidth} opts={opts} />
      ))}
    </View>
  )
}

function Block({ block, opts, suffix }: { block: MdBlock; opts: RichTextOptions; suffix?: ReactNode }) {
  switch (block.type) {
    case 'code':
      return <CodeBlock text={block.text} />
    case 'quote':
      return (
        <View style={styles.quote}>
          <View style={styles.quoteBar} />
          <View style={styles.flex}>
            <MarkdownBlocks blocks={block.children} opts={opts} />
          </View>
        </View>
      )
    case 'list':
      return <ListBlock list={block} opts={opts} />
    case 'heading':
      return (
        <Text accessibilityRole="header" style={[styles.heading, { fontSize: HEADING[block.level], lineHeight: HEADING[block.level] * 1.3 }]}>
          <MarkdownInline nodes={block.children} opts={opts} />
          {suffix}
        </Text>
      )
    case 'subtext':
      return (
        <Text style={styles.subtext}>
          <MarkdownInline nodes={block.children} opts={opts} />
          {suffix}
        </Text>
      )
    case 'paragraph':
      return (
        <Text style={[styles.text, opts.jumbo && styles.jumbo, opts.textStyle]}>
          <MarkdownInline nodes={block.children} opts={opts} />
          {suffix}
        </Text>
      )
  }
}

const INLINE_SUFFIX = new Set<MdBlock['type']>(['paragraph', 'heading', 'subtext'])

/**
 * Blocos da mensagem (código, citação, títulos, listas, subtexto, parágrafo). `suffix` (o "(editada)") vai no fim
 * do último bloco de texto, na mesma linha; depois de um código ou lista, numa linha própria.
 */
export function MarkdownBlocks({ blocks, opts, suffix }: { blocks: MdBlock[]; opts: RichTextOptions; suffix?: ReactNode }) {
  const last = blocks[blocks.length - 1]
  const inline = Boolean(suffix && last && INLINE_SUFFIX.has(last.type))
  return (
    <>
      {blocks.map((block, i) => (
        <Block key={i} block={block} opts={opts} suffix={inline && block === last ? suffix : undefined} />
      ))}
      {suffix && !inline ? <Text style={styles.text}>{suffix}</Text> : null}
    </>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  text: { color: colors.textNormal, fontSize: fontSize.md, lineHeight: 22 },
  heading: { color: colors.textStrong, fontWeight: '700', marginTop: spacing.xs, marginBottom: 2 },
  subtext: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 16 },
  quote: { flexDirection: 'row', gap: spacing.md, marginVertical: 2 },
  quoteBar: { width: 4, borderRadius: 2, backgroundColor: colors.borderNormal },
  item: { flexDirection: 'row' },
  marker: { flexShrink: 0, paddingRight: 6, textAlign: 'right' },
  // A altura do emoji grande já vale enquanto ele carrega.
  jumbo: { lineHeight: 52 }
})
