import { ApiError } from '../../../../shared/api/client'

// A foto da transmissão enquanto o perfil está aberto, como no desktop: já, rápido até a primeira chegar e
// depois a cada 5 s (o servidor pede outra a quem transmite quando ela fica velha).

const POLL_MS = 5_000
const RETRY_MS = 1_500
const FAST_RETRIES = 4

/** Parou de transmitir ou não posso mais ver: não adianta insistir. */
const isGone = (err: unknown): boolean => err instanceof ApiError && (err.status === 404 || err.status === 403)

interface PollDeps {
  fetch: () => Promise<{ image: string | null }>
  onImage: (base64: string) => void
  onEnded: () => void
}

/** Começa a buscar; devolve o que para (a tela fechou). */
export function pollScreenPreview({ fetch, onImage, onEnded }: PollDeps): () => void {
  let cancelled = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let fastLeft = FAST_RETRIES
  const got = (image: string | null): void => {
    if (!image) return
    fastLeft = 0
    onImage(image)
  }
  const tick = async (): Promise<void> => {
    const failure = await fetch().then(
      ({ image }) => void (cancelled || got(image)),
      (err: unknown) => err
    )
    if (cancelled) return
    if (isGone(failure)) return onEnded()
    timer = setTimeout(() => void tick(), fastLeft > 0 ? RETRY_MS : POLL_MS)
    fastLeft = Math.max(0, fastLeft - 1)
  }
  void tick()
  return () => {
    cancelled = true
    clearTimeout(timer)
  }
}
