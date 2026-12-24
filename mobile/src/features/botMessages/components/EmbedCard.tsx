import { useMemo } from 'react'
import { Image, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { LinkText } from '../../chat/components/markdown/LinkText'
import { MarkdownBlocks } from '../../chat/components/markdown/MarkdownBlocks'
import type { RichTextOptions } from '../../chat/components/markdown/richTextOptions'
import { timeLabel } from '../../chat/lib/dayLabel'
import { hostLabel, labelTrust } from '../../chat/lib/markdown/linkLabel'
import { parseBlocks } from '../../chat/lib/markdown/parseBlocks'
import type { EmbedView } from '../lib/embedView'
import type { EmbedField } from '../lib/types'
import { EmbedImage } from './EmbedImage'

/** Texto de um cartão: o Markdown do chat, mais o `[rótulo](link)`. Cartão nunca pinga: @all e cargo ficam como texto. */
function EmbedText({ text, style = styles.text }: { text: string; style?: StyleProp<TextStyle> }) {
  const blocks = useMemo(() => parseBlocks(text, { links: true }), [text])
  const opts = useMemo<RichTextOptions>(() => ({ everyone: null, textStyle: style }), [style])
  return (
    <View>
      <MarkdownBlocks blocks={blocks} opts={opts} />
    </View>
  )
}

/** Título ou autor: link quando o cartão trouxe um endereço válido e o texto não finge ser outro. */
function MaybeLink({ href, text }: { href: string | null; text: string }) {
  const trust = href ? labelTrust(text, href) : 'fake'
  if (!href || trust === 'fake') return <>{text}</>
  return (
    <LinkText href={href}>
      {text}
      {trust === 'show-host' ? hostLabel(href) : null}
    </LinkText>
  )
}

const SmallIcon = ({ src }: { src: string | null }) => (src ? <Image source={{ uri: src }} style={styles.icon} /> : null)

function EmbedAuthor({ author }: { author: EmbedView['author'] }) {
  if (!author) return null
  return (
    <View style={styles.line}>
      <SmallIcon src={author.iconUrl} />
      <Text style={styles.author}>
        <MaybeLink href={author.href} text={author.name} />
      </Text>
    </View>
  )
}

/** Campos "em linha" ficam lado a lado enquanto couberem; na tela estreita, um embaixo do outro. */
function FieldRow({ row }: { row: EmbedField[] }) {
  return (
    <View style={styles.fields}>
      {row.map((field, i) => (
        <View key={i} style={styles.field}>
          <EmbedText text={field.name} style={styles.fieldName} />
          <EmbedText text={field.value} />
        </View>
      ))}
    </View>
  )
}

function EmbedFooter({ view }: { view: EmbedView }) {
  const { footer, timestamp } = view
  const text = [footer?.text, timestamp && timeLabel(timestamp, new Date())].filter(Boolean).join(' · ')
  if (!text) return null
  return (
    <View style={styles.line}>
      <SmallIcon src={footer?.iconUrl ?? null} />
      <Text style={styles.footer}>{text}</Text>
    </View>
  )
}

/** Cartão de um embed, com todas as partes do Discord. A cor vai na faixa da esquerda. */
export function EmbedCard({ view }: { view: EmbedView }) {
  const name = view.title || view.author?.name || 'do cartão'
  return (
    <View testID="embed" style={[styles.card, view.color ? { borderLeftColor: view.color } : null]}>
      <View style={styles.top}>
        <View style={styles.main}>
          <EmbedAuthor author={view.author} />
          {view.title ? (
            <Text style={styles.title}>
              <MaybeLink href={view.href} text={view.title} />
            </Text>
          ) : null}
          {view.description ? <EmbedText text={view.description} /> : null}
          {view.rows.map((row, i) => (
            <FieldRow key={i} row={row} />
          ))}
        </View>
        {view.thumbnail ? <EmbedImage image={view.thumbnail} label={`miniatura ${name}`} thumbnail /> : null}
      </View>
      {view.image ? <EmbedImage image={view.image} label={`imagem ${name}`} /> : null}
      <EmbedFooter view={view} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 512, marginTop: spacing.xs, gap: spacing.md, padding: spacing.md, borderRadius: radius.sm, borderLeftWidth: 4, borderLeftColor: colors.interactiveMuted, backgroundColor: colors.bgSurface },
  top: { flexDirection: 'row', gap: spacing.md },
  main: { flex: 1, minWidth: 0, gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: 20, height: 20, borderRadius: 10 },
  author: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  text: { fontSize: fontSize.sm, lineHeight: 20 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  field: { flexGrow: 1, flexBasis: 88, minWidth: 0 },
  fieldName: { fontSize: fontSize.sm, lineHeight: 20, color: colors.textStrong, fontWeight: '600' },
  footer: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.xs }
})
