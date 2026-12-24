import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Linking } from 'react-native'
import type { Message } from '../../chat/api/messages'
import { MessageTextContext } from '../../chat/components/markdown/messageTextContext'
import { MessageItem } from '../../chat/components/MessageItem'
import * as interactions from '../api/interactions'
import { useInteractionStore } from '../store/interactionStore'
import { BotReplies } from './BotReplies'
import { imageFit } from './EmbedImage'

jest.mock('../api/interactions', () => ({ sendInteraction: jest.fn() }))
jest.mock('../../chat/store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const send = jest.mocked(interactions.sendInteraction)
const bot = { id: 'b1', username: 'dado', display_name: 'Dado', is_bot: true }
const message = (over: Partial<Message> = {}): Message => ({ id: 'm1', author_id: 'b1', author: bot, channel_id: 'c1', content: '', created_at: '2026-12-23T10:00:00Z', ...over })
const show = (over: Partial<Message> = {}, props: { showHeader?: boolean; onOpenProfile?: (id: string) => void } = {}) =>
  render(<MessageItem item={{ message: message(over), showHeader: props.showHeader ?? true, dayLabel: null }} timeZone="UTC" onOpenProfile={props.onOpenProfile} />)
const event = (type: string, payload: object) => act(() => useInteractionStore.getState().handleWsEvent({ type: `interaction:${type}`, payload }))
const button = (over: object = {}) => [{ type: 1 as const, components: [{ type: 2 as const, style: 1 as const, label: 'Aceito', custom_id: 'ok', ...over }] }]

beforeEach(() => {
  useInteractionStore.getState().reset()
  send.mockReset().mockResolvedValue({ interaction_id: 'i1' })
})
afterEach(() => useInteractionStore.getState().reset())

describe('quem escreveu', () => {
  it('selo BOT e Webhook ao lado do nome; pessoa não tem', async () => {
    const view = await show({ content: 'oi' })
    expect(screen.getByText('BOT')).toBeOnTheScreen()
    await view.rerender(<MessageItem item={{ message: message({ content: 'oi', webhook_id: 'b1' }), showHeader: true, dayLabel: null }} />)
    expect(screen.getByText('Webhook')).toBeOnTheScreen()
    await view.rerender(<MessageItem item={{ message: message({ content: 'oi', author: { ...bot, is_bot: false } }), showHeader: true, dayLabel: null }} />)
    expect(screen.queryByText(/BOT|Webhook/)).toBeNull()
  })

  it('o nome do bot abre o perfil; o do webhook, não (ele não tem)', async () => {
    const onOpenProfile = jest.fn()
    const view = await show({ content: 'oi' }, { onOpenProfile })
    await fireEvent.press(screen.getAllByRole('button', { name: 'Dado' })[0])
    expect(onOpenProfile).toHaveBeenCalledWith('b1')
    await view.rerender(<MessageItem item={{ message: message({ content: 'oi', webhook_id: 'b1' }), showHeader: true, dayLabel: null }} onOpenProfile={onOpenProfile} />)
    expect(screen.queryByRole('button', { name: 'Dado' })).toBeNull()
  })

  it('"Fulano usou /comando", com o apelido do servidor; tocar abre o perfil de quem usou', async () => {
    const onOpenProfile = jest.fn()
    const interaction = { user: { id: 'u1', username: 'Ana', display_name: 'Ana Paula' }, command: 'rolar' }
    const info = { labels: { ana: 'Aninha' }, roleColors: {}, mentionsMe: () => false }
    await render(
      <MessageTextContext.Provider value={info}>
        <MessageItem item={{ message: message({ content: '6', interaction }), showHeader: true, dayLabel: null }} onOpenProfile={onOpenProfile} />
      </MessageTextContext.Provider>
    )
    expect(screen.getByText('/rolar')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Aninha' }))
    expect(onOpenProfile).toHaveBeenCalledWith('u1')
  })
})

describe('cartão', () => {
  const embed = {
    title: 'Título',
    url: 'https://exemplo.com/x',
    description: 'veja [o site](https://exemplo.com/y) @all',
    color: 0xff0000,
    author: { name: 'GitHub' },
    footer: { text: 'rodapé' },
    fields: [{ name: 'Campo', value: 'valor', inline: true }],
    thumbnail: { proxy_url: '/api/external-images/1' },
    image: { proxy_url: '/api/external-images/2', width: 800, height: 400 }
  }

  it('todas as partes, com a cor na faixa; a reserva para app antigo não aparece', async () => {
    await show({ content: 'Título\nreserva', content_is_fallback: true, embeds: [embed] })
    for (const text of ['Título', 'GitHub', 'rodapé', 'Campo', 'valor']) expect(screen.getByText(text)).toBeOnTheScreen()
    expect(screen.queryByText(/reserva/)).toBeNull()
    expect(screen.getByTestId('embed')).toHaveStyle({ borderLeftColor: '#ff0000' })
    expect(screen.getByRole('imagebutton', { name: 'Abrir imagem Título' })).toBeOnTheScreen()
  })

  it('título e link com rótulo abrem o endereço', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    await show({ embeds: [embed] })
    await fireEvent.press(screen.getByRole('link', { name: 'Título' }))
    await fireEvent.press(screen.getByRole('link', { name: 'o site' }))
    expect(open.mock.calls.map((c) => c[0])).toEqual(['https://exemplo.com/x', 'https://exemplo.com/y'])
  })

  it('imagem de fora nunca é carregada; a nossa que falha some', async () => {
    await show({ embeds: [{ title: 'x', image: { proxy_url: 'https://mau.com/a.png' } }] })
    expect(screen.queryByRole('imagebutton')).toBeNull()
    await show({ embeds: [embed] })
    const image = screen.getByRole('imagebutton', { name: 'Abrir miniatura Título' })
    await fireEvent(image.children[0] as never, 'error')
    expect(screen.queryByRole('imagebutton', { name: 'Abrir miniatura Título' })).toBeNull()
  })

  it('tamanho: cabe na altura máxima e não estica imagem pequena', () => {
    expect(imageFit(null).aspectRatio).toBeCloseTo(16 / 9)
    expect(imageFit({ width: 100, height: 50 })).toEqual({ aspectRatio: 2, maxWidth: 100 })
    expect(imageFit({ width: 1000, height: 1000 })).toEqual({ aspectRatio: 1, maxWidth: 300 })
  })

  it('pessoa que escreve [rótulo](link) continua com o texto como veio', async () => {
    await show({ content: '[aqui](https://exemplo.com)', author: { ...bot, is_bot: false } })
    expect(screen.queryByRole('link', { name: 'aqui' })).toBeNull()
  })
})

describe('botões e listas', () => {
  it('apertar manda a interação e espera; a resposta tira a espera', async () => {
    await show({ components: button() })
    await fireEvent.press(screen.getByRole('button', { name: 'Aceito' }))
    expect(send).toHaveBeenCalledWith('channel:c1', { type: 'component', message_id: 'm1', custom_id: 'ok' })
    expect(screen.getByRole('button', { name: 'Aceito' })).toBeBusy()
    await event('update', { interaction_id: 'i1', channel_id: 'c1' })
    expect(screen.getByRole('button', { name: 'Aceito' })).not.toBeBusy()
  })

  it('sem resposta: o motivo embaixo, e dá para apertar de novo', async () => {
    await show({ components: button() })
    await fireEvent.press(screen.getByRole('button', { name: 'Aceito' }))
    await event('failed', { interaction_id: 'i1', channel_id: 'c1', reason: 'timeout' })
    expect(screen.getByText('O bot não respondeu.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Aceito' }))
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('desligado não manda; o de link abre o navegador sem falar com o bot', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockClear().mockResolvedValue(undefined)
    const view = await show({ components: button({ disabled: true }) })
    await fireEvent.press(screen.getByRole('button', { name: 'Aceito' }))
    await view.rerender(<MessageItem item={{ message: message({ components: button({ style: 5, custom_id: undefined, url: 'https://exemplo.com' }) }), showHeader: true, dayLabel: null }} />)
    await fireEvent.press(screen.getByRole('link', { name: 'Aceito' }))
    expect(open).toHaveBeenCalledWith('https://exemplo.com')
    expect(send).not.toHaveBeenCalled()
  })

  const select = (over: object = {}) => [
    { type: 1 as const, components: [{ type: 3 as const, custom_id: 'cor', placeholder: 'Sua cor', options: [{ label: 'Azul', value: 'z' }, { label: 'Verde', value: 'v', description: 'a do mato' }], ...over }] }
  ]

  it('lista de uma escolha: tocar já manda, e a caixa mostra o que foi escolhido', async () => {
    await show({ components: select() })
    await fireEvent.press(screen.getByRole('button', { name: 'Sua cor' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Verde, a do mato' }))
    expect(send).toHaveBeenCalledWith('channel:c1', { type: 'component', message_id: 'm1', custom_id: 'cor', values: ['v'] })
    expect(screen.getByRole('button', { name: 'Sua cor: Verde' })).toBeOnTheScreen()
  })

  it('lista de várias: só manda no Confirmar, com o mínimo escolhido', async () => {
    await show({ components: select({ min_values: 2, max_values: 2 }) })
    await fireEvent.press(screen.getByRole('button', { name: 'Sua cor' }))
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Azul' }))
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled()
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Verde, a do mato' }))
    expect(screen.getByText('2 de 2')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    expect(send).toHaveBeenCalledWith('channel:c1', expect.objectContaining({ values: ['z', 'v'] }))
  })
})

describe('fim da conversa', () => {
  const run = () => act(() => useInteractionStore.getState().runCommand({ room: 'channel:c1', bot, command: 'rolar', options: {} }))

  it('espera, avisa que o bot pensa e mostra a resposta que só eu vejo, com botões e dispensar', async () => {
    await render(<BotReplies room="channel:c1" />)
    await run()
    expect(screen.getByText('/rolar Dado recebeu o comando…')).toBeOnTheScreen()
    await event('deferred', { interaction_id: 'i1', channel_id: 'c1' })
    expect(screen.getByText('/rolar Dado está pensando…')).toBeOnTheScreen()
    await event('reply', { interaction_id: 'i1', channel_id: 'c1', message: { ...message({ content: 'deu 6', components: button() }), id: 'e1', ephemeral: true } })
    expect(screen.getByText('deu 6')).toBeOnTheScreen()
    expect(screen.queryByText(/pensando/)).toBeNull()
    // A efêmera não está no banco: o botão dela diz de que interação veio.
    await fireEvent.press(screen.getByRole('button', { name: 'Aceito' }))
    expect(send).toHaveBeenLastCalledWith('channel:c1', { type: 'component', message_id: 'e1', custom_id: 'ok', interaction_id: 'i1' })
    await fireEvent.press(screen.getByRole('button', { name: 'Dispensar' }))
    expect(screen.queryByText('deu 6')).toBeNull()
  })

  it('o bot não respondeu: tentar de novo manda o mesmo comando; dispensar tira', async () => {
    await render(<BotReplies room="channel:c1" />)
    await run()
    await event('failed', { interaction_id: 'i1', channel_id: 'c1', reason: 'unavailable' })
    expect(screen.getByText('/rolar O bot está fora do ar.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(send).toHaveBeenCalledTimes(2)
    expect(send.mock.calls[1]).toEqual(send.mock.calls[0])
    await event('failed', { interaction_id: 'i1', channel_id: 'c1', reason: 'timeout' })
    await fireEvent.press(screen.getByRole('button', { name: 'Dispensar' }))
    expect(screen.queryByText(/rolar/)).toBeNull()
  })

  it('a de outra sala não aparece aqui', async () => {
    await render(<BotReplies room="channel:c2" />)
    await run()
    expect(screen.queryByText(/rolar/)).toBeNull()
  })
})
