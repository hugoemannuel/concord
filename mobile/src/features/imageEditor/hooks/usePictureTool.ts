import { useEffect, useRef } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import type { Size } from '../lib/cropBox'
import type { EditState } from '../lib/editState'
import type { PickedPicture } from '../lib/pictures'
import { newPicture } from '../lib/pictureLayer'
import { viewportOf } from '../lib/viewport'
import type { Items } from './useItems'

/** Põe na foto a figurinha escolhida, quando ela termina de baixar. */
export function usePictureTool(
  natural: Size | undefined,
  now: EditState,
  items: Items
): (picked: Promise<PickedPicture>) => void {
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  return (picked) => {
    if (!natural) return
    const { image, view } = viewportOf(natural, now, natural, false)
    picked.then(
      (picture) => {
        if (!alive.current) return
        const layer = newPicture(now.crop, view, image, picture)
        items.put(layer)
        items.select(layer.id)
      },
      () => showToast('Não foi possível usar essa figurinha.', 'error')
    )
  }
}
