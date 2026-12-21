/**
 * Contexto que não sai de "suspended" (política de autoplay sem gesto, ex.: web;
 * computador sem saída de áudio) nunca processa nada, e o `resume()` pode nem
 * responder: depois disto conta como erro, e quem chama segue pelo alternativo.
 */
const RESUME_TIMEOUT_MS = 2_000

export async function resumeWithTimeout(ctx: AudioContext): Promise<void> {
  if (ctx.state === 'running') return
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('AudioContext suspenso')), RESUME_TIMEOUT_MS)
  })
  try {
    await Promise.race([ctx.resume(), timeout])
  } finally {
    clearTimeout(timer)
  }
}
