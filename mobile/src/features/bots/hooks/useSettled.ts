import { useEffect, useState } from 'react'

const DELAY_MS = 300

/** O texto depois que a pessoa para de digitar. */
export function useSettled(text: string): string {
  const [settled, setSettled] = useState(text)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), DELAY_MS)
    return () => clearTimeout(timer)
  }, [text])
  return settled
}
