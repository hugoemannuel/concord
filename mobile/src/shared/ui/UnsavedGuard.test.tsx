import { fireEvent, render, screen } from '@testing-library/react-native'
import { useIsFocused } from 'expo-router'
import { mockHardwareBack } from '../../../tests/mocks/hardwareBack'
import { Button } from './Button'
import { UnsavedBar } from './UnsavedBar'
import { UnsavedGuard } from './UnsavedGuard'

jest.mock('expo-router', () => ({ useIsFocused: jest.fn(() => true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const screenWith = (dirty: boolean, onBack: () => void) => (
  <UnsavedGuard onBack={onBack}>
    {(back) => (
      <>
        <Button title="Voltar" onPress={back} />
        {dirty ? <UnsavedBar saving={false} onReset={jest.fn()} onSave={jest.fn()} /> : null}
      </>
    )}
  </UnsavedGuard>
)

let pressBack: () => Promise<boolean>
beforeEach(() => {
  jest.mocked(useIsFocused).mockReturnValue(true)
  pressBack = mockHardwareBack()
})

describe('UnsavedGuard', () => {
  it('sem mudança, volta direto (e o Voltar do Android segue o caminho normal)', async () => {
    const onBack = jest.fn()
    await render(screenWith(false, onBack))
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(await pressBack()).toBe(false)
  })

  it('com rascunho, o Voltar do Android pergunta antes; cancelar mantém a tela', async () => {
    const onBack = jest.fn()
    await render(screenWith(true, onBack))
    expect(await pressBack()).toBe(true)
    expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onBack).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Sair sem salvar' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('salvou ou redefiniu: volta sem perguntar', async () => {
    const onBack = jest.fn()
    const { rerender } = await render(screenWith(true, onBack))
    await rerender(screenWith(false, onBack))
    expect(await pressBack()).toBe(false)
  })

  it('com outra tela por cima, não segura o Voltar dela', async () => {
    jest.mocked(useIsFocused).mockReturnValue(false)
    await render(screenWith(true, jest.fn()))
    expect(await pressBack()).toBe(false)
  })
})
