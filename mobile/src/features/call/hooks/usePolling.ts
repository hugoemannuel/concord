import { useEffect, useRef } from 'react'

/** Lê já e a cada `ms` enquanto a tela estiver montada, uma leitura por vez; a que termina depois de sair é ignorada. */
export function usePolling<T>(read: () => Promise<T>, onValue: (value: T) => void, ms: number): void {
  const latest = useRef({ read, onValue })
  useEffect(() => {
    latest.current = { read, onValue }
  })
  useEffect(() => {
    let alive = true
    let busy = false
    const tick = async (): Promise<void> => {
      if (busy) return
      busy = true
      const value = await latest.current.read().finally(() => (busy = false))
      if (alive) latest.current.onValue(value)
    }
    void tick()
    const timer = setInterval(() => void tick(), ms)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [ms])
}
