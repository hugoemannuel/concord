import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import type { MdBlock, MdList } from '../../lib/markdown/types'
import { MarkdownInline, MONO } from './MarkdownInline'
import type { RichTextOptions } from './richTextOptions'

const HEADING = { 1: fontSize.xl, 2: fontSize.lg, 3: 18 } as const

function ListBlock({ list, opts, nested = false }: { list: MdList; opts: RichTextOptions; nested?: boolean }) {
  return (
    <View>
      {list.items.map((item, i) => (
        <View key={i}>
          <View style={styles.item}>
            <Text style={styles.marker}>{list.ordered ? `${list.start + i}.` : nested ? '◦' : '•'}</Text>
            <Text style={[styles.text, styles.itemText, opts.textStyle]}>
              <MarkdownInline nodes={item.children} opts={opts} />
            </Text>
          </View>
          {item.nested ? (
            <View style={styles.nested}>
              <ListBlock list={item.nested} opts={opts} nested />
            </View>
          ) : null}
        </View>
      ))}
    </View>
  )
}

/** Bloco de código: rola para o lado em vez de quebrar a linha, como o <pre> do desktop. */
function CodeBlock({ text }: { text: string }) {
  return (
    <ScrollView horizontal style={styles.codeBlock} contentContainerStyle={styles.codeInner} showsHorizontalScrollIndicator={false}>
      <Text selectable style={styles.codeText}>
        {text}
      </Text>
    </ScrollView>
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
        <Text style={[styles.text, opts.textStyle]}>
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
  marker: { width: 24, color: colors.textNormal, fontSize: fontSize.md, lineHeight: 22, textAlign: 'center' },
  itemText: { flex: 1 },
  nested: { paddingLeft: 24 },
  codeBlock: { marginVertical: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgTertiary },
  codeInner: { padding: spacing.sm },
  codeText: { fontFamily: MONO, fontSize: fontSize.sm, lineHeight: 20, color: colors.textNormal }
})
