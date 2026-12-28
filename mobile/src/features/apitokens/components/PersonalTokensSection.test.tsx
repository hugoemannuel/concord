import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { PersonalToken } from '../api/tokens'
import { PersonalTokensSection } from './PersonalTokensSection'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../shared/lib/copyText', () => ({ copyText: jest.fn() }))
jest.mock('../api/tokens', () => ({ fetchTokens: jest.fn(), createToken: jest.fn(), deleteToken: jest.fn() }))
import { copyText } from '../../../shared/lib/copyText'
import { createToken, deleteToken, fetchTokens } from '../api/tokens'

const DAY = 24 * 3600_000
const token: PersonalToken = {
  id: 't1',
  name: 'Backup',
  scopes: ['perfil.ler', 'mensagens.ler'],
  created_at: '2026-12-20T15:00:00Z',
  last_used_at: new Date(Date.now() - 3 * 3600_000).toISOString(),
  expires_at: new Date(Date.now() + 30 * DAY).toISOString()
}
const scopes = [{ id: 'perfil.ler', summary: 'Ver o seu perfil' }]
const open = async (tokens: PersonalToken[], max = 25): Promise<void> => {
  jest.mocked(fetchTokens).mockResolvedValue({ tokens, scopes, max })
  await render(<PersonalTokensSection />)
  await screen.findByRole('button', { name: 'Criar token' })
}

beforeEach(() => jest.clearAllMocks())

describe('tokens pessoais', () => {
  it('nome, o que pode fazer, criado, último uso, validade e apagar com confirmação', async () => {
    await open([token])
    expect(screen.getByText('Ver perfil, ler mensagens')).toBeOnTheScreen()
    expect(screen.getByText('Criado em 20/12/2026')).toBeOnTheScreen()
    expect(screen.getByText('Usado há 3 h')).toBeOnTheScreen()
    expect(screen.getByText('Vence em 30 dias')).toBeOnTheScreen()
    jest.mocked(deleteToken).mockResolvedValue(undefined)
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar Backup' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar token' }))
    expect(await screen.findByText('Nenhum token ainda.')).toBeOnTheScreen()
  })

  it('sem validade e nunca usado', async () => {
    await open([{ ...token, last_used_at: undefined, expires_at: undefined }])
    expect(screen.getByText('Nunca usado')).toBeOnTheScreen()
    expect(screen.getByText('Não vence')).toBeOnTheScreen()
  })

  it('no limite, trava o botão e diz o que fazer', async () => {
    await open([token], 1)
    expect(screen.getByRole('button', { name: 'Criar token' })).toBeDisabled()
    expect(screen.getByText('Você já tem 1 tokens, o máximo. Apague um para criar outro.')).toBeOnTheScreen()
  })

  it('cria: pede nome e permissão, mostra o token uma vez e a folha só fecha no "Já guardei"', async () => {
    await open([])
    jest.mocked(createToken).mockResolvedValue({ token: 'sp_segredo', credential: token })
    await fireEvent.press(screen.getByRole('button', { name: 'Criar token' }))
    const submit = () => screen.getAllByRole('button', { name: 'Criar token' }).at(-1)!
    await fireEvent.press(submit())
    expect(screen.getByText('Dê um nome ao token.')).toBeOnTheScreen()
    expect(screen.getByText('Marque pelo menos uma permissão.')).toBeOnTheScreen()
    expect(createToken).not.toHaveBeenCalled()
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Backup')
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Ver o seu perfil' }))
    await fireEvent.press(submit())
    expect(await screen.findByText('sp_segredo')).toBeOnTheScreen()
    expect(createToken).toHaveBeenCalledWith({ name: 'Backup', scopes: ['perfil.ler'], expires_in_days: 90 })
    expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Copiar Token' }))
    expect(copyText).toHaveBeenCalledWith('sp_segredo', 'Copiado.')
    await fireEvent.press(screen.getByRole('button', { name: 'Já guardei' }))
    await waitFor(() => expect(screen.queryByText('sp_segredo')).toBeNull())
    expect(screen.getByText('Backup')).toBeOnTheScreen()
  })

  it('não carregou: tentar de novo', async () => {
    jest.mocked(fetchTokens).mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue({ tokens: [], scopes, max: 25 })
    await render(<PersonalTokensSection />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Nenhum token ainda.')).toBeOnTheScreen()
  })
})
