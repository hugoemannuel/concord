// Prévia de um anexo de texto: porte do lib/textFile do desktop.
import { fetchMediaFile } from '../api/mediaFile'

/** A prévia na conversa lê só o começo do arquivo. */
export const PREVIEW_BYTES = 16 * 1024
/** A folha com o arquivo carrega até 1 MB; o resto, só baixando. */
export const VIEWER_BYTES = 1024 * 1024
/** Linhas da prévia fechada (no desktop são 20: a tela do celular é menor). */
export const PREVIEW_LINES = 8
/** Quantas letras cabem, mais ou menos, numa linha do cartão na tela estreita. */
const LINE_CHARS = 32
/** Aviso único de falha da prévia (cartão e folha). */
export const PREVIEW_FAILED = 'Não foi possível carregar a prévia.'

type FetchFile = (attachmentId: string, init?: RequestInit) => Promise<Response>

/** O corte no meio de uma letra acentuada deixa o caractere de erro no fim; servidor que ignora o Range manda tudo. */
export function trimHead(text: string, maxBytes: number): string {
  return text.slice(0, maxBytes).replace(/\uFFFD+$/, '')
}

/** Começo (maxBytes) de um arquivo de texto do chat. Falha → rejeita. */
export async function fetchTextHead(attachmentId: string, maxBytes: number, fetchFile: FetchFile = fetchMediaFile): Promise<string> {
  const res = await fetchFile(attachmentId, { headers: { Range: `bytes=0-${maxBytes - 1}` } })
  if (!res.ok) throw new Error(`arquivo indisponível (${res.status})`)
  return trimHead(await res.text(), maxBytes)
}

/**
 * O espaço da prévia, conhecido antes de baixar (pelo tamanho do arquivo) para a conversa não pular: quantas
 * linhas e se cabe o "Mostrar mais" embaixo.
 */
export function previewBox(sizeBytes: number): { lines: number; more: boolean } {
  const lines = Math.max(1, Math.ceil(sizeBytes / LINE_CHARS))
  return { lines: Math.min(PREVIEW_LINES, lines), more: lines > PREVIEW_LINES }
}

/** O texto passa das linhas da prévia? (sem isso, o "Mostrar mais" não mostraria nada) */
export function hasMoreText(text: string): boolean {
  return text.split('\n').reduce((total, line) => total + Math.max(1, Math.ceil(line.length / LINE_CHARS)), 0) > PREVIEW_LINES
}

/** A folha mostra só o primeiro 1 MB (e a linha "…" no fim). */
export const viewerTruncated = (sizeBytes: number): boolean => sizeBytes > VIEWER_BYTES
