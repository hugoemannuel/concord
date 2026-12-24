import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { pickProfileImage } from '../../profile/lib/pickProfileImage'
import type { Channel } from '../../servers/api/channels'
import { useServersStore } from '../../servers/store/serversStore'
import * as webhooks from '../api/webhooks'
import { webhook } from '../lib/webhookFixture'
import { ServerWebhooksSection } from './ServerWebhooksSection'

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../profile/lib/pickProfileImage', () => ({ pickProfileImage: jest.fn() }))
jest.mock('../api/webhooks')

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
    await press('Copiar endereço para o GitHub')
    expect(Clipboard.setStringAsync).toHaveBeenLastCalledWith('http://localhost:8080/api/webhooks/w2/segredo/github')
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
