import { useEffect, useState } from 'react'

/** A hora atual (ms), atualizada a cada `everyMs`: as contagens de prazo. */
export function useAgora(everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), everyMs)
    return () => window.clearInterval(id)
  }, [everyMs])
  return now
}
