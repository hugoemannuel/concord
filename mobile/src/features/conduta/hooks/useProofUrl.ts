import { useEffect, useState } from 'react'
import { fetchProof, type LocalProof } from '../lib/proofFile'

export type ProofState = { status: 'loading' } | { status: 'ready'; url: string } | { status: 'failed' }

/** Baixa a imagem de prova com o token e devolve o arquivo local, apagado ao sair da tela. */
export function useProofUrl(serverId: string, proofId: string): ProofState {
  const [state, setState] = useState<ProofState>({ status: 'loading' })
  useEffect(() => {
    let proof: LocalProof | null = null
    let cancelled = false
    setState({ status: 'loading' })
    fetchProof(serverId, proofId)
      .then((loaded) => {
        if (cancelled) return loaded.discard()
        proof = loaded
        setState({ status: 'ready', url: loaded.uri })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'failed' })
      })
    return () => {
      cancelled = true
      proof?.discard()
    }
  }, [serverId, proofId])
  return state
}
