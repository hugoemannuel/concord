import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState } from 'react-native'
import type { Connection } from '../api/connections'
import { askPhrase } from '../lib/askPhrase'
import { McpSection } from './McpSection'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../shared/lib/copyText', () => ({ copyText: jest.fn() }))
jest.mock('../../bots/lib/openLink', () => ({ openLink: jest.fn() }))
jest.mock('../api/connections', () => ({ fetchConnections: jest.fn(), deleteConnection: jest.fn() }))
import { copyText } from '../../../shared/lib/copyText'
import { deleteConnection, fetchConnections } from '../api/connections'

const claude: Connection = {
  id: 'c1',
  client_name: 'Claude',
  client_host: 'claude.ai',
  scopes: ['perfil.ler', 'mensagens.ler'],
  created_at: '2026-12-20T10:00:00Z',
  last_used_at: new Date(Date.now() - 3 * 3600_000).toISOString()
}
const view = (connections: Connection[]) => ({ mcp_url: 'https://app/mcp', connections })

let onAppState: (state: 'active') => void = () => {}

beforeEach(() => {
  jest.mocked(fetchConnections).mockReset().mockResolvedValue(view([]))
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    onAppState = listener as typeof onAppState
    return { remove: () => {} } as never
  })
})

describe('Configurações → IA (MCP)', () => {
  it('a frase pronta vem primeiro; o passo a passo fica fechado até pedir', async () => {
    await render(<McpSection />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Copiar frase' }))
    expect(copyText).toHaveBeenCalledWith(askPhrase('https://app/mcp'), 'Copiado.')
    expect(screen.queryByText('IAs ligadas')).toBeNull()
    expect(screen.queryByText('https://app/mcp')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Não conectou? Veja o passo a passo' }))
    expect(screen.getByText('https://app/mcp')).toBeOnTheScreen()
    expect(screen.getByRole('link', { name: 'claude.ai/customize/connectors' })).toBeOnTheScreen()
  })

  it('a IA ligada mostra o que pode fazer e desliga depois de confirmar', async () => {
    jest.mocked(fetchConnections).mockResolvedValue(view([claude, { ...claude, id: 'c2', client_name: 'Robô', client_host: '' }]))
    jest.mocked(deleteConnection).mockResolvedValue(undefined)
    await render(<McpSection />)
    expect(await screen.findByText('claude.ai')).toBeOnTheScreen()
    expect(screen.getByText('Endereço não conferido')).toBeOnTheScreen()
    expect(screen.getAllByText('Ver perfil, ler mensagens')).toHaveLength(2)
    expect(screen.getAllByText('Usada há 3 h')).toHaveLength(2)
    await fireEvent.press(screen.getByRole('button', { name: 'Desligar Claude' }))
    expect(deleteConnection).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Desligar' }))
    await waitFor(() => expect(screen.queryByText('claude.ai')).toBeNull())
    expect(deleteConnection).toHaveBeenCalledWith('c1')
  })

  it('voltou para o app: a IA que ligou no navegador já aparece', async () => {
    await render(<McpSection />)
    await screen.findByRole('button', { name: 'Copiar frase' })
    jest.mocked(fetchConnections).mockResolvedValue(view([claude]))
    await act(async () => onAppState('active'))
    expect(await screen.findByText('IAs ligadas')).toBeOnTheScreen()
  })

  it('não carregou: tentar de novo', async () => {
    jest.mocked(fetchConnections).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await render(<McpSection />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: 'Copiar frase' })).toBeOnTheScreen()
  })
})
