import { useEffect, useState } from 'react'
import { editableType } from '../lib/photo'

/** Dá para editar este arquivo? (foto parada; GIF e imagem animada não). Falso enquanto lê. */
export function useStillImage(file: File): boolean {
  const [still, setStill] = useState(false)
  useEffect(() => {
    let alive = true
    editableType(file).then(
      (type) => alive && setStill(type !== null),
      () => {}
    )
    return () => {
      alive = false
    }
  }, [file])
  return still
}
