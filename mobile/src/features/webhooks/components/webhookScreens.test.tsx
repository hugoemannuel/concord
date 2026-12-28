import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { pickProfileImage } from '../../profile/lib/pickProfileImage'
import type { Channel } from '../../servers/api/channels'
import { useServersStore } from '../../servers/store/serversStore'
import * as webhooks from '../api/webhooks'
import { webhook } from '../lib/webhookFixture'
import { useWebhookFocusStore } from '../store/webhookFocusStore'
import { ChannelWebhooksLink } from './ChannelWebhooksLink'
import { ServerWebhooksSection } from './ServerWebhooksSection'

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../profile/lib/pickProfileImage', () => ({ pickProfileImage: jest.fn() }))
jest.mock('../api/webhooks')
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))

const api = jest.mocked(webhooks)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const toast = () => useToastStore.getState().current?.text
const channel = (id: string, name: string, type = 'text') => ({ id, name, type }) as Channel
const hook = webhook({ name: 'Avisos', channel_id: 'c1' })
const setup = async (list = [hook]) => {
  api.listServerWebhooks.mockResolvedValue(list)
  await render(<ServerWebhooksSection serverId="s1" />)
  await screen.findByRole('button', { name: 'Criar webhook' })
}

beforeEach(() => {
  jest.clearAllMocks()
  useServersStore.setState({ channelsByServer: { s1: [channel('v', 'sala', 'voice'), channel('c1', 'geral'), channel('c2', 'deploy')] } })
})

describe('webhooks do servidor', () => {
  it('criar num canal de texto e já abrir o endereço para copiar', async () => {
    api.createWebhook.mockResolvedValue(webhook({ id: 'w2', name: 'GitHub', channel_id: 'c2', path: '/api/webhooks/w2/segredo' }))
    await setup([])
    expect(screen.getByText('Nenhum webhook neste servidor ainda.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Criar webhook' })).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Nome'), ' GitHub ')
    await press('Canal: #geral')
    expect(screen.queryByRole('radio', { name: '#sala' })).toBeNull()
    await fireEvent.press(screen.getByRole('radio', { name: '#deploy' }))
    await press('Criar webhook')
    expect(api.createWebhook).toHaveBeenCalledWith('c2', 'GitHub')
    await screen.findByRole('button', { name: 'Copiar endereço' })
    await press('Copiar endereço')
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('http://localhost:8080/api/webhooks/w2/segredo')
    // Na tela, o segredo fica escondido.
    expect(screen.queryByText(/segredo/)).toBeNull()
    await press('Avisos do GitHub')
    await press('Copiar endereço para o GitHub')
    expect(Clipboard.setStringAsync).toHaveBeenLastCalledWith('http://localhost:8080/api/webhooks/w2/segredo/github')
    // O exemplo do terminal copia o endereço inteiro, mas mostra o segredo escondido.
    await press('Pelo terminal ou por um programa')
    await press('Copiar curl')
    expect(Clipboard.setStringAsync).toHaveBeenLastCalledWith(expect.stringContaining('/w2/segredo"'))
    expect(screen.queryByText(/segredo/)).toBeNull()
  })

  it('vindo de Editar canal: só os dele, com o canal já marcado, e "Ver todos"', async () => {
    useWebhookFocusStore.getState().focus('c2')
    await setup([hook, webhook({ id: 'w3', name: 'Loja', channel_id: 'c2' })])
    expect(screen.getByText('Mostrando só os de #deploy.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Avisos' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Canal: #deploy' })).toBeOnTheScreen()
    await press('Ver todos')
    expect(screen.getByRole('button', { name: 'Avisos' })).toBeOnTheScreen()
    // A próxima visita mostra todos.
    expect(useWebhookFocusStore.getState().channelId).toBeNull()
  })

  it('atalho em Editar canal: só para quem gerencia o servidor, e só em canal de texto', async () => {
    const onOpen = jest.fn()
    useAuthStore.setState({ user: { id: 'eu' } as never })
    useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'outro' }] })
    const link = (type: string) => <ChannelWebhooksLink serverId="s1" channel={channel('c1', 'geral', type)} onOpen={onOpen} />
    await render(link('text'))
    expect(screen.queryByText('Webhooks')).toBeNull()
    await act(async () => useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'eu' }] }))
    await press('Abrir os webhooks do canal')
    expect(onOpen).toHaveBeenCalled()
    expect(useWebhookFocusStore.getState().channelId).toBe('c1')
    expect(router.push).toHaveBeenCalledWith('/servidor/s1/configuracoes/webhooks')
    await screen.rerender(link('voice'))
    expect(screen.queryByText('Webhooks')).toBeNull()
    useWebhookFocusStore.getState().clear()
  })

  it('testar, trocar o endereço e apagar, com confirmação', async () => {
    api.renewWebhookToken.mockResolvedValue(webhook({ ...hook, token: 'novo', path: '/api/webhooks/w1/novo' }))
    await setup()
    await press('Avisos')
    await press('Testar agora')
    expect(api.sendWebhookTest).toHaveBeenCalledWith(hook, expect.stringContaining('Avisos'))
    await press('Gerar endereço novo')
    await press('Gerar novo')
    await waitFor(() => expect(toast()).toContain('Endereço novo pronto'))
    await press('Copiar endereço')
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('http://localhost:8080/api/webhooks/w1/novo')
    await press('Apagar webhook')
    await fireEvent.press(screen.getAllByRole('button', { name: 'Apagar webhook' }).at(-1)!)
    expect(api.deleteWebhook).toHaveBeenCalledWith('w1')
    expect(await screen.findByText('Nenhum webhook neste servidor ainda.')).toBeOnTheScreen()
  })

  it('mudar o nome e a foto; recusa do servidor vira aviso', async () => {
    const file = { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png' }
    jest.mocked(pickProfileImage).mockResolvedValue({ file })
    api.uploadWebhookAvatar.mockResolvedValue(hook)
    api.updateWebhook.mockRejectedValueOnce(new ApiError(404, 'x', 'webhook_not_found'))
    await setup()
    await press('Avisos')
    await press('Trocar foto')
    await waitFor(() => expect(api.uploadWebhookAvatar).toHaveBeenCalledWith('w1', file))
    await fireEvent.changeText(screen.getAllByLabelText('Nome').at(-1)!, 'Novo')
    await press('Salvar')
    expect(api.updateWebhook).toHaveBeenCalledWith('w1', { name: 'Novo', channel_id: 'c1' })
    await waitFor(() => expect(toast()).toBe('Este webhook não existe mais.'))
  })
})
