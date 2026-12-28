import { act } from '@testing-library/react-native'
import { BackHandler } from 'react-native'

type Handler = () => boolean | null | undefined

/** O Voltar do Android nos testes: chama os ouvintes do último ao primeiro, como o aparelho. Devolve quem resolveu. */
export function mockHardwareBack(): () => Promise<boolean> {
  const handlers: Handler[] = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
    handlers.push(handler as Handler)
    return { remove: () => void handlers.splice(handlers.indexOf(handler as Handler), 1) }
  })
  return async () => {
    let handled = false
    await act(async () => {
      handled = [...handlers].reverse().some((handler) => handler() === true)
    })
    return handled
  }
}
