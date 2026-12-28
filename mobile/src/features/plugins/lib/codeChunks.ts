/** Linhas por pedaço: pequeno o bastante para a lista desenhar só o que está na tela. */
const LINES = 30
/** Código compactado vem numa linha só, de centenas de KB: ela é cortada para não travar a tela. */
const MAX_LINE = 2000

function cut(line: string): string[] {
  if (line.length <= MAX_LINE) return [line]
  const parts: string[] = []
  for (let i = 0; i < line.length; i += MAX_LINE) parts.push(line.slice(i, i + MAX_LINE))
  return parts
}

/** O código em pedaços para uma lista virtualizada; nada se perde, só entram quebras nas linhas enormes. */
export function codeChunks(code: string): string[] {
  const lines = code.replace(/\r\n?/g, '\n').split('\n').flatMap(cut)
  const chunks: string[] = []
  let block: string[] = []
  let size = 0
  for (const line of lines) {
    if (block.length === LINES || (size > 0 && size + line.length > MAX_LINE)) {
      chunks.push(block.join('\n'))
      block = []
      size = 0
    }
    block.push(line)
    size += line.length
  }
  chunks.push(block.join('\n'))
  return chunks
}
