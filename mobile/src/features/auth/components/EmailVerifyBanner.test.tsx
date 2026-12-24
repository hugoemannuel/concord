import { fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { resendVerification } from '../api/auth'
import { useAuthStore } from '../store/authStore'
import { EmailVerifyBanner } from './EmailVerifyBanner'

jest.mock('expo-secure-store')
jest.mock('../api/auth', () => ({ resendVerification: jest.fn() }))

const signIn = (email_verified?: boolean) => useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu', email: 'e@x.com', email_verified } })

describe('EmailVerifyBanner', () => {
  it('só aparece quando o servidor diz que não foi confirmado', async () => {
    signIn(undefined)
    await render(<EmailVerifyBanner />)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('reenvia e diz para onde foi; dá para fechar', async () => {
    signIn(false)
    jest.mocked(resendVerification).mockResolvedValue({ sent: true })
    await render(<EmailVerifyBanner />)
    await fireEvent.press(screen.getByRole('button', { name: 'Reenviar e-mail' }))
    expect(await screen.findByText('Enviamos um novo e-mail para e@x.com.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Reenviar e-mail' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar aviso' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('falha: mostra o motivo e deixa tentar de novo', async () => {
    signIn(false)
    jest.mocked(resendVerification).mockRejectedValue(new ApiError(429, 'x'))
    await render(<EmailVerifyBanner />)
    await fireEvent.press(screen.getByRole('button', { name: 'Reenviar e-mail' }))
    expect(await screen.findByText('Muitas tentativas. Espere um pouco e tente de novo.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Reenviar e-mail' })).toBeOnTheScreen()
  })
})
