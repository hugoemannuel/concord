// Cópia do desktop (frontend/src/renderer/src/features/chat/lib/markdown): mantenha os dois iguais.
// Só aqui, por enquanto: bloco de código dentro do item da lista (`MdListItem.code`), que o desktop ainda não trata.
import { parseInline } from './parseInline'
import type { MdBlock, MdCode, MdInline, MdList, MdListItem } from './types'

// Blocos da mensagem (regras do Discord), sempre no começo da linha: bloco de
// código, citação (> e >>>), títulos (# a ###), listas, subtexto (-#) e
// parágrafo. O texto de cada bloco vira trechos no parseInline.

const FENCE = '```'
const HEADING = /^(#{1,3}) +(\S.*)$/
const SUBTEXT = /^-# +(\S.*)$/
const LIST_ITEM = /^( *)([-*]|\d{1,9}\.) +(\S.*)$/
/** Bloco de código recuado embaixo de um item da lista. */
const INDENTED_FENCE = /^ {2,}(```.*)$/
/** Primeira linha do bloco de código que é a linguagem (aceita e ignorada). */
const LANG = /^[\w+#.-]*$/

interface Cursor {
  lines: string[]
  i: number
  /** Dentro de citação não há outra citação (como no Discord). */
  inQuote: boolean
  /** Aceita `[rótulo](endereço)` (mensagem de bot e webhook). */
  links: boolean
}

export interface ParseOptions {
  inQuote?: boolean
  links?: boolean
}

const inline = (c: Cursor, text: string): MdInline[] => parseInline(text, 0, c.links)

const current = (c: Cursor): string => c.lines[c.i]

function isQuoteStart(line: string, inQuote: boolean): boolean {
  return !inQuote && (line.startsWith('> ') || line.startsWith('>>> '))
}

/** A linha abre outro bloco? (o parágrafo para antes dela) */
function isBlockStart(line: string, inQuote: boolean): boolean {
  return (
    line.startsWith(FENCE) ||
    isQuoteStart(line, inQuote) ||
    HEADING.test(line) ||
    SUBTEXT.test(line) ||
    LIST_ITEM.test(line)
  )
}

/** Separa a linguagem (primeira linha, uma palavra) do conteúdo. */
function splitLang(inner: string): { lang: string; text: string } {
  const nl = inner.indexOf('\n')
  if (nl < 0 || !LANG.test(inner.slice(0, nl))) return { lang: '', text: inner }
  return { lang: inner.slice(0, nl), text: inner.slice(nl + 1).replace(/\n$/, '') }
}

/** Bloco de código a partir da linha atual (`first`: ela sem o marcador ou o recuo); sem fechamento, null (vira texto). */
function takeCode(c: Cursor, first = current(c)): MdCode | null {
  const rest = [first, ...c.lines.slice(c.i + 1)].join('\n')
  const close = rest.indexOf(FENCE, FENCE.length)
  if (close < 0) return null
  const after = rest.slice(close + FENCE.length).replace(/^\n/, '')
  c.lines = after ? after.split('\n') : []
  c.i = 0
  return { type: 'code', ...splitLang(rest.slice(FENCE.length, close)) }
}

function takeQuote(c: Cursor): MdBlock {
  const line = current(c)
  if (line.startsWith('>>> ')) {
    const rest = [line.slice(4), ...c.lines.slice(c.i + 1)].join('\n')
    c.i = c.lines.length
    return { type: 'quote', children: parseBlocks(rest, { inQuote: true, links: c.links }) }
  }
  const inner: string[] = []
  while (c.i < c.lines.length && current(c).startsWith('> ')) {
    inner.push(current(c).slice(2))
    c.i++
  }
  return { type: 'quote', children: parseBlocks(inner.join('\n'), { inQuote: true, links: c.links }) }
}

const newList = (marker: string): MdList => {
  const ordered = marker !== '-' && marker !== '*'
  return { type: 'list', ordered, start: ordered ? parseInt(marker, 10) : 1, items: [] }
}

const lastItem = (list: MdList): MdListItem | undefined => list.items[list.items.length - 1]

/** A lista em que o item entra: recuo de 2+ espaços aninha no item anterior. Trocar o tipo encerra (null). */
function listFor(list: MdList, indent: string, marker: string): MdList | null {
  const parent = lastItem(list)
  if (indent.length >= 2 && parent) return (parent.nested ??= newList(marker))
  return newList(marker).ordered === list.ordered ? list : null
}

/** Código de um item: sem o recuo que todas as linhas têm em comum (nem o da linha do fechamento). */
function dedent(code: MdCode): MdCode {
  const lines = code.text.replace(/\n *$/, '').split('\n')
  const indents = lines.filter((line) => line.trim()).map((line) => line.search(/\S/))
  const common = indents.length ? Math.min(...indents) : 0
  return { ...code, text: lines.map((line) => line.slice(common)).join('\n') }
}

/** O texto do item abre um ``` que só fecha em outra linha? (na mesma linha é código no meio da frase) */
const opensCode = (text: string): boolean => text.startsWith(FENCE) && !text.includes(FENCE, FENCE.length)

function takeItem(c: Cursor, list: MdList, [, indent, marker, text]: RegExpExecArray): boolean {
  const target = listFor(list, indent, marker)
  if (!target) return false
  const code = opensCode(text) ? takeCode(c, text) : null
  if (code) {
    target.items.push({ children: [], nested: null, code: [dedent(code)] })
    return true
  }
  target.items.push({ children: inline(c, text), nested: null })
  c.i++
  return true
}

/** Bloco de código recuado embaixo do último item (ou do aninhado dele): faz parte do item. */
function takeItemCode(c: Cursor, list: MdList): boolean {
  const fence = INDENTED_FENCE.exec(current(c))
  const code = fence && takeCode(c, fence[1])
  if (!code) return false
  const parent = lastItem(list)!
  const item = (parent.nested && lastItem(parent.nested)) ?? parent
  item.code = [...(item.code ?? []), dedent(code)]
  return true
}

/** Itens seguidos, com o código que houver dentro deles. */
function takeList(c: Cursor): MdList {
  const list = newList(LIST_ITEM.exec(current(c))![2])
  while (c.i < c.lines.length) {
    const item = LIST_ITEM.exec(current(c))
    if (!(item ? takeItem(c, list, item) : takeItemCode(c, list))) break
  }
  return list
}

/** A primeira linha sempre entra (mesmo um ``` sem fechamento); as seguintes até outro bloco. */
function takeParagraph(c: Cursor): MdBlock {
  const lines = [current(c)]
  c.i++
  while (c.i < c.lines.length && !isBlockStart(current(c), c.inQuote)) {
    lines.push(current(c))
    c.i++
  }
  return { type: 'paragraph', children: inline(c, lines.join('\n')) }
}

function takeLine(c: Cursor, regex: RegExp, build: (m: RegExpExecArray) => MdBlock): MdBlock | null {
  const m = regex.exec(current(c))
  if (!m) return null
  c.i++
  return build(m)
}

function takeBlock(c: Cursor): MdBlock {
  const line = current(c)
  const code = line.startsWith(FENCE) ? takeCode(c) : null
  if (code) return code
  if (isQuoteStart(line, c.inQuote)) return takeQuote(c)
  if (LIST_ITEM.test(line)) return takeList(c)
  return (
    takeLine(c, HEADING, (m) => ({
      type: 'heading',
      level: m[1].length as 1 | 2 | 3,
      children: inline(c, m[2])
    })) ??
    takeLine(c, SUBTEXT, (m) => ({ type: 'subtext', children: inline(c, m[1]) })) ??
    takeParagraph(c)
  )
}

/** Texto da mensagem → blocos. */
export function parseBlocks(text: string, { inQuote = false, links = false }: ParseOptions = {}): MdBlock[] {
  if (!text) return []
  const c: Cursor = { lines: text.split('\n'), i: 0, inQuote, links }
  const blocks: MdBlock[] = []
  while (c.i < c.lines.length) blocks.push(takeBlock(c))
  return blocks
}
