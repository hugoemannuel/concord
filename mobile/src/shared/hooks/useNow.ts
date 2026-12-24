// Cópia do desktop (frontend/src/renderer/src/shared/hooks/useNow.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'

/** Hora atual, atualizada a cada `intervalMs`: prazos vencem na tela sem recarregar. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
