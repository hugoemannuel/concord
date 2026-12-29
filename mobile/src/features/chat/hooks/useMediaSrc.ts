import { useCallback, useEffect, useState } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
import { mediaFileUrl } from '../lib/attachments'
import { ensureMediaToken, invalidateMediaToken } from '../store/mediaToken'

/**
 * URL autenticada de um anexo, montada só quando active vira true. A URL é
 * fixada na primeira vez. Se o arquivo falhar (token vencido), tenta uma vez
 * com token novo; na segunda falha, failed = true (retry começa de novo).
 */
export function useMediaSrc(
  attachmentId: string,
  active: boolean,
  /** Anexo de comentário de proposta: arquivo público, sem token. */
  directUrl?: string | null
): { src: string | null; onError: () => void; failed: boolean; retry: () => void } {
  const [src, setSrc] = useState<string | null>(null)
  const [usedToken, setUsedToken] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [retried, setRetried] = useState(false)
  const [directFailed, setDirectFailed] = useState(false)

  useEffect(() => {
    if (directUrl || !active || src || failed) return
    let cancelled = false
    ensureMediaToken()
      .then((token) => {
        if (cancelled) return
        setUsedToken(token)
        setSrc(mediaFileUrl(API_BASE_URL, attachmentId, token))
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [directUrl, active, src, failed, attachmentId])

  const onError = useCallback(() => {
    if (retried) {
      setFailed(true)
      return
    }
    setRetried(true)
    invalidateMediaToken(usedToken ?? undefined)
    setSrc(null)
  }, [retried, usedToken])

  const retry = useCallback(() => {
    setRetried(false)
    setSrc(null)
    setFailed(false)
    setDirectFailed(false)
  }, [])

  const onDirectError = useCallback(() => setDirectFailed(true), [])

  if (directUrl) return { src: active && !directFailed ? mediaSrc(directUrl) : null, onError: onDirectError, failed: directFailed, retry }
  return { src, onError, failed, retry }
}
