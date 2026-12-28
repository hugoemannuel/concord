import { useCallback, useLayoutEffect, useRef } from 'react'

/** A mesma função entre os renders, sempre chamando a versão mais nova: linha de lista com `memo` não redesenha à toa. */
export function useStableCallback<A extends unknown[], R>(callback: (...args: A) => R): (...args: A) => R {
  const latest = useRef(callback)
  useLayoutEffect(() => {
    latest.current = callback
  })
  return useCallback((...args: A) => latest.current(...args), [])
}
