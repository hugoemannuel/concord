import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { logoutAll } from '../../../auth/api/account'
import { leaveDevice } from '../../lib/leaveDevice'
import { LogoutAllSheet } from './LogoutAllSheet'

jest.mock('../../../auth/api/account', () => ({ logoutAll: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../lib/leaveDevice', () => ({ leaveDevice: jest.fn().mockResolvedValue(undefined) }))

describe('LogoutAllSheet', () => {
  // Regressão: o erro era engolido e só este aparelho saía; a pessoa achava que os outros tinham saído também.
  it('o servidor falhou: avisa, continua logado e deixa tentar de novo', async () => {
    jest.mocked(logoutAll).mockRejectedValueOnce(new Error('rede')).mockResolvedValue(undefined)
    await render(<LogoutAllSheet onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Sair de todos' }))
    expect(await screen.findByText('Não foi possível encerrar as sessões. Tente de novo.')).toBeOnTheScreen()
    expect(leaveDevice).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Sair de todos' }))
    await waitFor(() => expect(leaveDevice).toHaveBeenCalledTimes(1))
  })
})
