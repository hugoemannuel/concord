import { renderHook } from '@testing-library/react-native'
import { useScrollToCurrent } from './useScrollToCurrent'

async function setup() {
  const { result } = await renderHook(() => useScrollToCurrent())
  const scrollTo = jest.fn()
  result.current.ref.current = { scrollTo } as never
  return { ...result.current, scrollTo }
}

it('abre a lista na versão atual, em qualquer ordem das medidas', async () => {
  const a = await setup()
  a.onCurrentAt(500)
  a.onContentReady()
  expect(a.scrollTo).toHaveBeenLastCalledWith({ y: 436, animated: false })
  const b = await setup()
  b.onContentReady()
  expect(b.scrollTo).not.toHaveBeenCalled()
  b.onCurrentAt(20)
  expect(b.scrollTo).toHaveBeenCalledWith({ y: 0, animated: false })
})

it('depois de abrir, não puxa a pessoa de volta', async () => {
  const { onCurrentAt, onContentReady, scrollTo } = await setup()
  onCurrentAt(500)
  onContentReady()
  scrollTo.mockClear()
  onCurrentAt(700)
  onContentReady()
  expect(scrollTo).not.toHaveBeenCalled()
})
