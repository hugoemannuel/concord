import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import * as tokens from '../api/tokens'
import { PersonalTokensSection } from './PersonalTokensSection'
import { TokenList } from './TokenList'

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../auth/lib/secureTokens')
jest.mock('../api/tokens')

const api = jest.mocked(tokens)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const NOW = Date.parse('2026-12-23T13:00:00Z')
const token: tokens.PersonalToken = {
  id: 't1',
  name: 'Backup',
  scopes: ['perfil.ler', 'mensagens.ler'],
  created_at: '2026-12-20T15:00:00Z',
  last_used_at: '2026-12-23T10:00:00Z',
  expires_at: '2027-01-22T13:00:00Z'
}
const scopes = [{ id: 'perfil.ler', summary: 'Ver o seu perfil' }]

beforeEach(() => {
  jest.clearAllMocks()
  api.fetchTokens.mockResolvedValue({ tokens: [token], scopes, max: 2 })
})

it('nome, o que pode fazer, criado, último uso e validade; vencido e sem validade', async () => {
  const { rerender } = await render(<TokenList tokens={[token]} now={NOW} onRemove={jest.fn()} />)
  for (const text of ['Backup', 'Ver perfil, ler mensagens', 'Criado em 20/12/2026', 'Usado há 3 h', 'Vence em 30 dias']) expect(screen.getByText(text)).toBeOnTheScreen()
  await rerender(<TokenList tokens={[{ ...token, last_used_at: undefined, expires_at: undefined }]} now={NOW} onRemove={jest.fn()} />)
  expect(screen.getByText('Nunca usado')).toBeOnTheScreen()
  expect(screen.getByText('Não vence')).toBeOnTheScreen()
})

it('cria: pede nome e permissão, mostra o token uma vez e a folha não fecha sem "Já guardei"', async () => {
  api.createToken.mockResolvedValue({ token: 'sp_segredo', credential: { ...token, id: 't2', name: 'Robô' } })
  await render(<PersonalTokensSection />)
  await screen.findByText('Backup')
  await press('Criar token')
  await fireEvent.press(screen.getAllByRole('button', { name: 'Criar token' }).at(-1)!)
  expect(screen.getByText('Dê um nome ao token.')).toBeOnTheScreen()
  expect(screen.getByText('Marque pelo menos uma permissão.')).toBeOnTheScreen()
  await fireEvent.changeText(screen.getByLabelText('Nome'), 'Robô')
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Ver o seu perfil' }))
  await fireEvent.press(screen.getAllByRole('button', { name: 'Criar token' }).at(-1)!)
  expect(api.createToken).toHaveBeenCalledWith({ name: 'Robô', scopes: ['perfil.ler'], expires_in_days: 90 })
  expect(await screen.findByText('sp_segredo')).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull()
  await press('Copiar')
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith('sp_segredo')
  await press('Já guardei')
  expect(screen.queryByText('sp_segredo')).toBeNull()
  // Chegou ao limite: trava e diz por quê.
  expect(screen.getByText('Você já tem 2 tokens, o máximo. Apague um para criar outro.')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Criar token' })).toBeDisabled()
})

it('apagar pede confirmação; falhou ao carregar deixa tentar de novo', async () => {
  api.deleteToken.mockResolvedValue(undefined)
  api.fetchTokens.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await render(<PersonalTokensSection />)
  await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
  await screen.findByText('Backup')
  await press('Apagar Backup')
  await press('Apagar token')
  await waitFor(() => expect(screen.getByText('Nenhum token ainda.')).toBeOnTheScreen())
})
