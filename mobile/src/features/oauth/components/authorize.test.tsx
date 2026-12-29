import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'
import { ApiError } from '../../../shared/api/client'
import { useAuthStore } from '../../auth/store/authStore'
import { usePendingLinkStore } from '../../links/store/pendingLinkStore'
import type { Proposal } from '../api/authorization'
import { parseAuthorizeSearch } from '../lib/authorizeRequest'
import { AuthorizeScreen } from './AuthorizeScreen'

jest.mock('../../auth/lib/secureTokens')
jest.mock('../../settings/lib/signOut', () => ({ signOutHere: jest.fn().mockResolvedValue(undefined) }))
jest.mock('../api/authorization', () => ({ describeAuthorization: jest.fn(), decideAuthorization: jest.fn() }))
import { signOutHere } from '../../settings/lib/signOut'
import { decideAuthorization, describeAuthorization } from '../api/authorization'

const REQUEST = parseAuthorizeSearch('?client_id=abc&state=s')
const PROPOSAL: Proposal = {
  client: { name: 'Claude', host: 'claude.ai' },
  redirect: { host: 'claude.ai', kind: 'web' },
  scopes: [
    { id: 'perfil.ler', summary: 'Ver o seu perfil' },
    { id: 'mensagens.ler', summary: 'Ler e buscar as mensagens que você vê' }
  ]
}
const onHome = jest.fn()
const open = async (over: Partial<Proposal> = {}): Promise<void> => {
  jest.mocked(describeAuthorization).mockResolvedValue({ ...PROPOSAL, ...over })
  await render(<AuthorizeScreen request={REQUEST} onHome={onHome} />)
  await screen.findByText('O que ele vai poder fazer')
}
const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ status: 'signedIn', user: { id: 'u1', username: 'ana', display_name: 'Ana Lima', email: 'a@b.co' } })
  usePendingLinkStore.setState({ path: null })
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
})

describe('pedido de um programa', () => {
  it('diz quem pede, para onde volta, em qual conta e o que vai poder fazer', async () => {
    await open()
    expect(screen.getByText('Ligar Claude à sua conta?')).toBeOnTheScreen()
    expect(screen.getByText(/A Salinha conferiu: o pedido é de/)).toBeOnTheScreen()
    expect(screen.getByText(/Depois, você volta para/)).toBeOnTheScreen()
    expect(screen.getByText('@ana')).toBeOnTheScreen()
    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2)
  })

  it('sem domínio conferido avisa que ninguém garante quem é', async () => {
    await open({ client: { name: '', host: '' } })
    expect(screen.getByText('Ligar Programa sem nome à sua conta?')).toBeOnTheScreen()
    expect(screen.getByText(/A Salinha não conferiu quem é este programa/)).toBeOnTheScreen()
  })

  it('programa neste aparelho: só continua quem acabou de ligá-lo', async () => {
    await open({ redirect: { host: 'localhost:3118', kind: 'loopback' } })
    expect(screen.getByText(/Só continue se você acabou de ligar esse programa/)).toBeOnTheScreen()
  })

  it('autoriza só o que ficou marcado e volta para o programa', async () => {
    await open()
    jest.mocked(decideAuthorization).mockResolvedValue({ redirect_to: 'https://claude.ai/cb?code=1' })
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Ler e buscar as mensagens que você vê' }))
    await fireEvent.press(button('Autorizar'))
    expect(await screen.findByText('Programa ligado')).toBeOnTheScreen()
    expect(decideAuthorization).toHaveBeenCalledWith(REQUEST, true, ['perfil.ler'])
    expect(Linking.openURL).toHaveBeenCalledWith('https://claude.ai/cb?code=1')
  })

  it('nenhuma permissão marcada trava só o Autorizar, e diz por quê', async () => {
    await open()
    for (const box of screen.getAllByRole('checkbox')) await fireEvent.press(box)
    expect(button('Autorizar')).toBeDisabled()
    expect(button('Recusar')).toBeEnabled()
    expect(screen.getByText('Marque pelo menos uma permissão para autorizar.')).toBeOnTheScreen()
  })

  it('recusar não manda permissão nenhuma', async () => {
    await open()
    jest.mocked(decideAuthorization).mockResolvedValue({ redirect_to: 'https://claude.ai/cb?error=access_denied' })
    await fireEvent.press(button('Recusar'))
    expect(await screen.findByText('Pedido recusado')).toBeOnTheScreen()
    expect(decideAuthorization).toHaveBeenCalledWith(REQUEST, false, [])
  })

  it('a volta por um endereço que não vale não abre nada', async () => {
    await open()
    jest.mocked(decideAuthorization).mockResolvedValue({ redirect_to: 'intent://x#Intent;end' })
    await fireEvent.press(button('Autorizar'))
    expect(await screen.findByText('O programa não abriu sozinho. Comece de novo por ele.')).toBeOnTheScreen()
    expect(Linking.openURL).not.toHaveBeenCalled()
  })

  it('trocar de conta sai desta e guarda o pedido para depois do login', async () => {
    await open()
    await fireEvent.press(screen.getByRole('link', { name: 'Trocar de conta' }))
    await waitFor(() => expect(usePendingLinkStore.getState().path).toBe('/autorizar?pedido=~3Fclient_id~3Dabc~26state~3Ds'))
    expect(signOutHere).toHaveBeenCalled()
  })
})

describe('os outros estados', () => {
  it('sem rede: tentar de novo', async () => {
    jest.mocked(describeAuthorization).mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(PROPOSAL)
    await render(<AuthorizeScreen request={REQUEST} onHome={onHome} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Ligar Claude à sua conta?')).toBeOnTheScreen()
  })

  it('pedido recusado pelo servidor: explica e oferece a volta', async () => {
    jest.mocked(describeAuthorization).mockRejectedValue(new ApiError(400, 'não vale', undefined, { redirect_to: 'https://claude.ai/cb?error=x' }))
    await render(<AuthorizeScreen request={REQUEST} onHome={onHome} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Voltar para o programa' }))
    expect(Linking.openURL).toHaveBeenCalledWith('https://claude.ai/cb?error=x')
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })

  it('link sem o programa: explica, sem perguntar nada ao servidor', async () => {
    await render(<AuthorizeScreen request={null} onHome={onHome} />)
    expect(screen.getByText(/Este link está incompleto/)).toBeOnTheScreen()
    await fireEvent.press(button('Ir para a Salinha'))
    expect(onHome).toHaveBeenCalled()
    expect(describeAuthorization).not.toHaveBeenCalled()
  })
})
