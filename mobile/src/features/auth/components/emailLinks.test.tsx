import { fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { getMe, verifyEmail } from '../api/auth'
import { useAuthStore } from '../store/authStore'
import { ResetPasswordForm } from './ResetPasswordForm'
import { VerifyEmailScreen } from './VerifyEmailScreen'

jest.mock('../lib/secureTokens')
jest.mock('../api/auth', () => ({ verifyEmail: jest.fn(), getMe: jest.fn() }))

const ME = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@b.co', email_verified: true }

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState(useAuthStore.getInitialState(), true)
})

describe('VerifyEmailScreen', () => {
  it('na conta: confirma, atualiza a conta (o aviso do topo some) e abre o app', async () => {
    useAuthStore.setState({ status: 'signedIn', accessToken: 'a', user: { ...ME, email_verified: false } })
    jest.mocked(verifyEmail).mockResolvedValue(undefined)
    jest.mocked(getMe).mockResolvedValue(ME)
    const onDone = jest.fn()
    await render(<VerifyEmailScreen token="t1" onDone={onDone} />)
    expect(await screen.findByText('Prontinho. Convites e servidores liberados.')).toBeOnTheScreen()
    expect(verifyEmail).toHaveBeenCalledTimes(1)
    expect(verifyEmail).toHaveBeenCalledWith('t1')
    expect(useAuthStore.getState().user?.email_verified).toBe(true)
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir a Salinha' }))
    expect(onDone).toHaveBeenCalled()
  })

  it('link vencido ou sem código: diz e leva ao login', async () => {
    useAuthStore.setState({ status: 'signedOut' })
    jest.mocked(verifyEmail).mockRejectedValue(new ApiError(400, 'x'))
    const { unmount } = await render(<VerifyEmailScreen token="velho" onDone={() => {}} />)
    expect(await screen.findByText('Este link é inválido ou expirou. Peça um novo.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ir para o login' })).toBeOnTheScreen()
    await unmount()
    jest.mocked(verifyEmail).mockClear()
    await render(<VerifyEmailScreen token="" onDone={() => {}} />)
    expect(screen.getByText('Este link é inválido ou expirou. Peça um novo.')).toBeOnTheScreen()
    expect(verifyEmail).not.toHaveBeenCalled()
  })
})

describe('ResetPasswordForm', () => {
  const type = (text: string) => fireEvent.changeText(screen.getByLabelText('Senha nova'), text)
  const save = () => fireEvent.press(screen.getByRole('button', { name: 'Salvar senha nova' }))

  it('confere a senha antes de mandar e salva com o código do link', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined)
    await render(<ResetPasswordForm token="t1" onSave={onSave} onAskNewLink={() => {}} />)
    await type('curta')
    await save()
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toBeOnTheScreen()
    await type('senha-forte-123')
    await save()
    expect(onSave).toHaveBeenCalledWith('t1', 'senha-forte-123')
  })

  it('link vencido: diz e deixa pedir outro', async () => {
    const onAskNewLink = jest.fn()
    await render(<ResetPasswordForm token="t1" onSave={jest.fn().mockRejectedValue(new ApiError(400, 'x'))} onAskNewLink={onAskNewLink} />)
    await type('senha-forte-123')
    await save()
    expect(await screen.findByText('Este link é inválido ou expirou. Peça um novo.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Pedir novo link' }))
    expect(onAskNewLink).toHaveBeenCalled()
  })

  it('link sem código', async () => {
    await render(<ResetPasswordForm token="" onSave={jest.fn()} onAskNewLink={() => {}} />)
    expect(screen.getByText('Peça um novo link para criar a senha.')).toBeOnTheScreen()
  })
})
