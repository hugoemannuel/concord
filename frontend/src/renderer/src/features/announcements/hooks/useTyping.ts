import { useEffect, useState } from 'react'
import { watchTyping } from '../lib/typingWatch'

/** A pessoa está digitando num campo agora. */
export function useTyping(): boolean {
  const [typing, setTyping] = useState(false)
  useEffect(() => watchTyping(window, setTyping), [])
  return typing
}
