import type { Readable } from 'stream'
import { LineBuffer } from './liveProcess'

// O stderr do helper no log da live: é onde ele diz por que ficou sem som ou por
// que a placa falhou. Com teto, para um erro em laço não encher o disco.

export const MAX_LINES = 200
const MAX_LINE_CHARS = 500

export function logHelperStderr(stderr: Readable | null, log: (message: string) => void): void {
  const lines = new LineBuffer()
  let left = MAX_LINES
  stderr?.setEncoding('utf8')
  stderr?.on('data', (chunk: string) => {
    const fresh = lines.push(chunk).slice(0, left)
    left -= fresh.length
    fresh.forEach((line) => log(`helper: ${line.slice(0, MAX_LINE_CHARS)}`))
  })
}

/** Mensagens de rede podem trazer o token da sala (JWT) no endereço: ele não vai para o arquivo. */
export function withoutTokens(message: string): string {
  return message.replace(/eyJ[\w-]*(\.[\w-]+)*/g, '[token]')
}
