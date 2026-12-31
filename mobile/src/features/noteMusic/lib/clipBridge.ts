import type { ClipRange } from './noteMusic'

// A conversa com a página que corta a música (ADR 0165). O arquivo vai em pedaços de base64 e só o trecho volta. A
// página é a do desktop (frontend/.../noteMusic/pages/noteClipEmbed.ts), gerada em noteClipHtml.generated.ts.

export interface CutClip {
  base64: string
  mimeType: string
  durationMs: number
}

type Reply = { type: 'ready' } | { type: 'opened'; title: string | null } | ({ type: 'clip' } & CutClip) | { type: 'failed' }

/** Múltiplo de 4: cada pedaço é um base64 inteiro. */
export const CHUNK = 512 * 1024
export const READY_MS = 15_000
export const OPEN_MS = 30_000
export const CUT_MS = 60_000

interface Waiting {
  type: Reply['type']
  resolve: (reply: Reply) => void
  reject: (err: Error) => void
  timer: ReturnType<typeof setTimeout>
}

export interface ClipBridge {
  /** O que a página mandou. */
  receive: (data: string) => void
  /** Entrega o arquivo e devolve o nome da música nos metadados. */
  open: (base64: string) => Promise<string | null>
  cut: (range: ClipRange, songMs: number) => Promise<CutClip>
  /** A janela fechou: quem espera recebe o erro. */
  dispose: () => void
  /** A página morreu e outra está abrindo: espera o "pronta" dela. */
  restart: () => void
}

function parseReply(data: string): Reply | null {
  try {
    return JSON.parse(data) as Reply
  } catch {
    return null
  }
}

/** `run` executa um script na página. Um pedido por vez. */
export function createClipBridge(run: (script: string) => void): ClipBridge {
  let waiting: Waiting | null = null
  let ready = false
  let onReady: (() => void) | null = null

  const settle = (finish: (w: Waiting) => void): void => {
    const current = waiting
    if (!current) return
    waiting = null
    clearTimeout(current.timer)
    finish(current)
  }
  const fail = (reason: string): void => settle((w) => w.reject(new Error(reason)))

  const wait = (type: Reply['type'], ms: number, start: () => void): Promise<Reply> => {
    fail('outro pedido')
    return new Promise((resolve, reject) => {
      waiting = { type, resolve, reject, timer: setTimeout(() => fail('demorou'), ms) }
      start()
    })
  }

  const whenReady = async (): Promise<void> => {
    if (!ready) await wait('ready', READY_MS, () => (onReady = () => settle((w) => w.resolve({ type: 'ready' }))))
  }

  return {
    receive: (data) => {
      const reply = parseReply(data)
      if (reply?.type === 'ready') {
        ready = true
        return onReady?.()
      }
      if (reply?.type === 'failed') return fail('a página não conseguiu')
      if (reply && reply.type === waiting?.type) settle((w) => w.resolve(reply))
    },
    open: async (base64) => {
      await whenReady()
      const reply = await wait('opened', OPEN_MS, () => {
        for (let at = 0; at < base64.length; at += CHUNK) run(`noteClip.push(${JSON.stringify(base64.slice(at, at + CHUNK))},${at === 0});true;`)
        run('noteClip.open();true;')
      })
      return (reply as { title: string | null }).title
    },
    cut: async (range, songMs) => {
      const { base64, mimeType, durationMs } = (await wait('clip', CUT_MS, () => run(`noteClip.cut(${JSON.stringify(range)},${songMs});true;`))) as { type: 'clip' } & CutClip
      return { base64, mimeType, durationMs }
    },
    dispose: () => fail('fechou'),
    restart: () => {
      ready = false
      fail('a página morreu')
    }
  }
}
