import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native'

interface SheetEntry {
  id: string
  node: ReactNode
  /** A tela que a abriu saiu da frente: a folha espera escondida, com o que a pessoa já escreveu. */
  hidden: boolean
}

interface SheetHost {
  put: (entry: SheetEntry) => void
  drop: (id: string) => void
}

const HostContext = createContext<SheetHost | null>(null)
const CoveredContext = createContext(false)
const ScreenFocusContext = createContext(true)

/** Há onde desenhar as folhas? Sem isso (teste de uma tela solta) a folha sai no lugar em que foi escrita. */
export const useHasSheetHost = (): boolean => useContext(HostContext) !== null

/** Esta tela está na frente, sem outra tela nem folha por cima? Só então o teclado que abriu é dela. */
export function useScreenInFront(): boolean {
  const covered = useContext(CoveredContext)
  const focused = useContext(ScreenFocusContext)
  return focused && !covered
}

const upsert = (list: SheetEntry[], entry: SheetEntry): SheetEntry[] =>
  list.some((e) => e.id === entry.id) ? list.map((e) => (e.id === entry.id ? entry : e)) : [...list, entry]

/** Escondido do leitor de tela, com tudo o que há dentro. */
const silent = (on: boolean) => ({ importantForAccessibility: on ? ('no-hide-descendants' as const) : ('auto' as const) })

/**
 * Onde as folhas do app aparecem: por cima das telas e embaixo dos avisos, na mesma janela. O `Modal` do Android abre
 * outra janela, que não encolhe com o teclado e cobre os avisos. Fica uma vez só, no layout raiz.
 */
export function SheetProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<SheetEntry[]>([])
  const [host] = useState<SheetHost>(() => ({
    put: (entry) => setEntries((list) => upsert(list, entry)),
    drop: (id) => setEntries((list) => list.filter((e) => e.id !== id))
  }))
  const top = entries.filter((e) => !e.hidden).at(-1)?.id
  return (
    <HostContext value={host}>
      <CoveredContext value={top !== undefined}>
        <View style={styles.app} {...silent(top !== undefined)}>
          {children}
        </View>
      </CoveredContext>
      {entries.map(({ id, node, hidden }) => (
        <View key={id} pointerEvents="box-none" style={[StyleSheet.absoluteFill, hidden && styles.hidden]} {...silent(id !== top)}>
          <ScreenFocusContext value={!hidden}>{node}</ScreenFocusContext>
        </View>
      ))}
    </HostContext>
  )
}

/** Em volta de cada tela: com outra na frente, as folhas dela se escondem e voltam junto com ela. */
export function SheetScreen({ focused, children }: { focused: boolean; children: ReactNode }) {
  return <ScreenFocusContext value={focused}>{children}</ScreenFocusContext>
}

/** Voltar do Android: vale para a folha de cima. Sem `onBack` (ex.: salvando) o toque não faz nada. */
function useSheetBack(onBack: (() => void) | undefined, active: boolean): void {
  const latest = useRef(onBack)
  useLayoutEffect(() => {
    latest.current = onBack
  })
  useEffect(() => {
    if (!active) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      latest.current?.()
      return true
    })
    return () => sub.remove()
  }, [active])
}

interface SheetPortalProps {
  onBack?: () => void
  children: ReactNode
}

/**
 * Leva a folha para o SheetProvider. Só o store e o que passa por props chegam ao conteúdo: um contexto criado pela
 * tela que abriu a folha não a alcança.
 */
export function SheetPortal({ onBack, children }: SheetPortalProps) {
  const host = useContext(HostContext)
  const hidden = !useContext(ScreenFocusContext)
  const id = useId()
  useSheetBack(onBack, !hidden)
  // O campo que ficou por baixo solta o teclado; o da folha só ganha o foco depois.
  useLayoutEffect(() => {
    if (host) Keyboard.dismiss()
  }, [host, hidden])
  useLayoutEffect(() => host?.put({ id, node: children, hidden }))
  useLayoutEffect(() => () => host?.drop(id), [host, id])
  return host ? null : children
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  hidden: { display: 'none' }
})
