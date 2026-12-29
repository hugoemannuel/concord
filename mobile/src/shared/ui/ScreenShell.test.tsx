import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { screenShell } from './ScreenShell'

const mockRouter = { canGoBack: () => true, back: jest.fn(), replace: jest.fn() }
jest.mock('expo-router', () => ({ useIsFocused: () => true, useRouter: () => mockRouter }))

function Broken(): never {
  throw new Error('boom')
}

const shell = (name: string, children = <Broken />) => screenShell({ route: { name }, children })

describe('ScreenShell', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}))
  afterEach(() => jest.restoreAllMocks())

  // Regressão: o erro de uma tela trocava o app inteiro pela tela de "Algo deu errado", sem saída.
  it('erro numa tela: só ela cai, e "Voltar" sai dela', async () => {
    await render(
      <>
        {shell('index', <Text>início</Text>)}
        {shell('perfil/[userId]')}
      </>
    )
    expect(screen.getByText('início')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('na tela inicial não há para onde voltar', async () => {
    await render(shell('index'))
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull()
  })
})
