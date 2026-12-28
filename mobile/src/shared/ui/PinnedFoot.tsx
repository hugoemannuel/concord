import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'

type Foot = StoreApi<{ node: ReactNode }>
const FootContext = createContext<Foot | null>(null)

/** Só ela redesenha quando a barra muda: a tela de cima, não. */
const FootView = ({ foot }: { foot: Foot }) => useStore(foot, (s) => s.node)

/** Tela com um pé que não rola (a `KeyboardScreen` já é uma). */
export function FootHost({ children }: { children: ReactNode }) {
  const [foot] = useState(() => createStore<{ node: ReactNode }>(() => ({ node: null })))
  return (
    <FootContext.Provider value={foot}>
      {children}
      <FootView foot={foot} />
    </FootContext.Provider>
  )
}

/** Prende `children` no pé da tela, de qualquer ponto do conteúdo que rola. Fora de uma tela com pé, fica onde está. */
export function PinToFoot({ children }: { children: ReactNode }) {
  const foot = useContext(FootContext)
  useEffect(() => foot?.setState({ node: children }), [foot, children])
  useEffect(() => () => foot?.setState({ node: null }), [foot])
  return foot ? null : children
}
