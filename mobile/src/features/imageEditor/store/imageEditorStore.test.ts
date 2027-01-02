import { ORIGINAL } from '../lib/editState'
import { useImageEditorStore } from './imageEditorStore'

const request = { original: { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png', size: 1 }, state: ORIGINAL }

describe('imageEditorStore', () => {
  it('quem pediu recebe o resultado e o editor fecha', async () => {
    const asked = useImageEditorStore.getState().open(request)
    expect(useImageEditorStore.getState().request).toBe(request)
    useImageEditorStore.getState().finish({ file: request.original })
    expect(await asked).toEqual({ file: request.original })
    expect(useImageEditorStore.getState().request).toBeNull()
  })

  it('abrir outra foto cancela a anterior', async () => {
    const first = useImageEditorStore.getState().open(request)
    const second = useImageEditorStore.getState().open({ ...request })
    expect(await first).toBeNull()
    useImageEditorStore.getState().finish(null)
    expect(await second).toBeNull()
  })
})
