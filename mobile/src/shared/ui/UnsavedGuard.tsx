import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useHardwareBack } from '../hooks/useHardwareBack'
import { ConfirmSheet } from './ConfirmSheet'

const MarkContext = createContext<(change: 1 | -1) => void>(() => {})

/** Avisa a tela que há rascunho enquanto `dirty` (a `UnsavedBar` já faz isso sozinha). */
export function useUnsavedMark(dirty = true): void {
  const mark = useContext(MarkContext)
  useEffect(() => {
    if (!dirty) return
    mark(1)
    return () => mark(-1)
  }, [dirty, mark])
}

/**
 * Tela com editor dentro: com mudança não salva, voltar (a seta ou o Voltar do Android) pergunta antes de perder o
 * rascunho. `children` recebe o voltar já protegido, para a seta do topo.
 */
export function UnsavedGuard({ onBack, children }: { onBack: () => void; children: (back: () => void) => ReactNode }) {
  const drafts = useRef(0)
  const [asking, setAsking] = useState(false)
  const mark = useCallback((change: 1 | -1) => {
    drafts.current += change
  }, [])
  const back = (): void => (drafts.current > 0 ? setAsking(true) : onBack())
  useHardwareBack(() => {
    if (drafts.current === 0) return false
    setAsking(true)
    return true
  })
  return (
    <MarkContext.Provider value={mark}>
      {children(back)}
      {asking ? (
        <ConfirmSheet title="Sair sem salvar?" confirmLabel="Sair sem salvar" onConfirm={async () => onBack()} onClose={() => setAsking(false)}>
          O que você mudou aqui vai ser perdido.
        </ConfirmSheet>
      ) : null}
    </MarkContext.Provider>
  )
}
