import { useCallback, useEffect, useState } from 'react'
import { getGuestPreview, type GuestPreview } from '../api/guestInvites'
import { ApiError } from '../../../shared/api/client'
import { GUEST_COPY } from '../lib/guestCopy'
import { guestErrorMessage } from '../lib/guestErrors'

export type GuestPreviewState =
  | { status: 'loading' }
  | { status: 'ready'; preview: GuestPreview }
  /** canRetry: a rede ou o servidor falhou (o link pode estar bom). */
  | { status: 'error'; message: string; canRetry: boolean }

type Loaded = { token: string; state: GuestPreviewState }

/** O servidor respondeu que o link não vale (e não que ele está fora do ar)? */
const refused = (err: unknown): boolean => err instanceof ApiError && err.status >= 400 && err.status < 500

export function previewError(err: unknown): GuestPreviewState {
  if (refused(err)) return { status: 'error', message: guestErrorMessage(err, GUEST_COPY.unavailable), canRetry: false }
  return { status: 'error', message: GUEST_COPY.previewFailed, canRetry: true }
}

/** A prévia do link de visitante (pública). */
export function useGuestPreview(token: string): { state: GuestPreviewState; retry: () => void } {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    const keep = (state: GuestPreviewState): void => {
      if (!cancelled) setLoaded({ token, state })
    }
    getGuestPreview(token)
      .then((preview) => keep({ status: 'ready', preview }))
      .catch((err: unknown) => keep(previewError(err)))
    return () => {
      cancelled = true
    }
  }, [token, attempt])
  const retry = useCallback(() => {
    setLoaded(null)
    setAttempt((n) => n + 1)
  }, [])
  // Trocou de link: carregando até a prévia nova chegar.
  return { state: loaded?.token === token ? loaded.state : { status: 'loading' }, retry }
}
