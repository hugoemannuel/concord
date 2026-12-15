import { useEffect, useState } from 'react'
import { fetchProof } from '../api/conduta'

export type ProofState = { status: 'loading' } | { status: 'ready'; url: string } | { status: 'failed' }

/** Baixa a imagem de prova com o token e devolve uma URL local (blob:), liberada ao desmontar. */
export function useProofUrl(serverId: string, proofId: string): ProofState {
  const [state, setState] = useState<ProofState>({ status: 'loading' })
  useEffect(() => {
    let url: string | null = null
    let cancelled = false
    setState({ status: 'loading' })
    fetchProof(serverId, proofId)
      .then((blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setState({ status: 'ready', url })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'failed' })
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [serverId, proofId])
  return state
}
