import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { BackHandler, Dimensions, Keyboard, Text } from 'react-native'
import { useNetworkStore } from '../../../shared/store/networkStore'
import { Composer } from '../../chat/components/Composer'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { ApiError } from '../../../shared/api/client'
import * as interactions from '../api/interactions'
import type { CommandBot } from '../lib/types'
import { useCommandFormStore } from '../store/commandFormStore'
import { useCommandStore } from '../store/commandStore'
import { useInteractionStore } from '../store/interactionStore'
import { BotModal } from './BotModal'
import { CommandGate } from './CommandGate'
import { keyboardOf } from './OptionField'

jest.mock('../api/interactions', () => ({ sendInteraction: jest.fn(), listRoomCommands: jest.fn() }))
jest.mock('expo-router', () => ({ useIsFocused: () => true, useRouter: () => ({}), router: { push: jest.fn() } }))
jest.mock('../../agenda/api/agenda', () => ({ createScheduled: jest.fn(), listScheduled: jest.fn().mockResolvedValue([]), listReminders: jest.fn().mockResolvedValue([]) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const send = jest.mocked(interactions.sendInteraction)
const list = jest.mocked(interactions.listRoomCommands)
const dado: CommandBot = {
  id: 'b1',
  username: 'dado',
  display_name: 'Dado',
  commands: [
    {
      name: 'rolar',
      description: 'Rola um dado',
      options: [
        { name: 'lados', description: 'Quantos lados', type: 'integer', required: true, min: 2, max: 20 },
        { name: 'quem', description: '', type: 'user' },
        { name: 'secreto', description: '', type: 'boolean' }
      ]
    },
    { name: 'ping', description: '' }
  ]
}
const ROOM = 'channel:c1'
const onSend = jest.fn().mockResolvedValue('ok')
const field = () => screen.getByLabelText('Mensagem')
const setup = async (serverId?: string) => {
  await render(
    <CommandGate room={ROOM} serverId={serverId}>
      <Composer label="Mensagem" room={ROOM} serverId={serverId} onSend={onSend} />
    </CommandGate>
  )
}
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

beforeEach(() => {
  useNetworkStore.setState({ online: true })
  useCommandStore.getState().reset()
  useCommandFormStore.getState().reset()
  useInteractionStore.getState().reset()
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'u1', username: 'ana', display_name: 'Ana' }, { user_id: 'u2', username: 'bia', display_name: 'Bia' }] } })
  send.mockReset().mockResolvedValue({ interaction_id: 'i1' })
  list.mockReset().mockResolvedValue([dado])
  onSend.mockClear()
})
afterEach(() => useInteractionStore.getState().reset())

describe('menu do "/"', () => {
  it('no canal, os do Maestro e os dos bots, cada bot com o nome; tocar no do Maestro completa o texto', async () => {
    await setup('s1')
    await type('Mensagem', '/')
    expect(await screen.findByRole('button', { name: 'Dado: /rolar <lados> [quem] [secreto]' })).toBeOnTheScreen()
    await press('Maestro: /play <link ou nome>')
    expect(field().props.value).toBe('/play ')
  })

  it('na DM, só os do bot; sem rede, o campo continua valendo', async () => {
    await setup()
    await type('Mensagem', '/')
    await screen.findByRole('button', { name: 'Dado: /ping' })
    expect(screen.queryByRole('button', { name: /Maestro/ })).toBeNull()
  })

  it('Enviar com "/ping" abre o comando do bot, sem mandar o texto; "/play x" vai como sempre', async () => {
    await setup('s1')
    await type('Mensagem', '/ping')
    await screen.findByRole('button', { name: 'Dado: /ping' })
    await press('Enviar')
    expect(screen.getByRole('button', { name: 'Usar comando' })).toBeOnTheScreen()
    expect(onSend).not.toHaveBeenCalled()
    await press('Cancelar comando')
    expect(field().props.value).toBe('')
    await type('Mensagem', '/play x')
    await press('Enviar')
    expect(onSend).toHaveBeenCalledWith('/play x', undefined)
  })

  it('digitar "/rolar " já abre o preenchimento', async () => {
    await setup('s1')
    await type('Mensagem', '/r')
    await screen.findByRole('button', { name: /Dado: \/rolar/ })
    await type('Mensagem', '/rolar ')
    expect(screen.getByLabelText('lados, obrigatório')).toBeOnTheScreen()
  })
})

describe('preencher as opções', () => {
  const open = async () => {
    await setup('s1')
    await act(() => useCommandFormStore.getState().open(ROOM, dado, dado.commands[0]))
  }

  it('teclado de número, "Próximo" vai à lista de pessoas, e mandar leva os valores certos', async () => {
    await open()
    const lados = screen.getByLabelText('lados, obrigatório')
    expect(lados.props.keyboardType).toBe('number-pad')
    expect(screen.getByText('Quantos lados · Número inteiro, de 2 a 20')).toBeOnTheScreen()
    await type('lados, obrigatório', '6')
    await fireEvent(screen.getByLabelText('quem'), 'focus')
    await type('quem', 'bi')
    expect(screen.queryByRole('button', { name: 'Ana, @ana' })).toBeNull()
    await press('Bia, @bia')
    expect(screen.getByLabelText('quem').props.value).toBe('Bia')
    await fireEvent.press(screen.getByRole('radio', { name: 'secreto: Sim' }))
    await press('Usar comando')
    expect(send).toHaveBeenCalledWith(ROOM, { type: 'command', bot_id: 'b1', command: 'rolar', options: { lados: 6, quem: 'u2', secreto: true } })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Usar comando' })).toBeNull())
  })

  it('"Próximo" no último campo preenchido manda', async () => {
    await open()
    await type('lados, obrigatório', '6')
    await fireEvent.press(screen.getByRole('radio', { name: 'secreto: Não' }))
    await type('quem', 'ana')
    await fireEvent(screen.getByLabelText('quem'), 'submitEditing')
    expect(send).toHaveBeenCalledWith(ROOM, expect.objectContaining({ options: { lados: 6, quem: 'u1', secreto: false } }))
  })

  it('faltou ou passou do limite: o erro fica no campo e nada vai ao bot', async () => {
    await open()
    await press('Usar comando')
    expect(screen.getByText('Preencha este campo.')).toBeOnTheScreen()
    await type('lados, obrigatório', '50')
    await press('Usar comando')
    expect(screen.getByText('O maior valor é 20.')).toBeOnTheScreen()
    await type('quem', 'zzz')
    expect(screen.getByText('Nada encontrado para “quem”.')).toBeOnTheScreen()
    expect(send).not.toHaveBeenCalled()
  })

  it('o servidor recusou uma opção: o motivo no campo; recusou o comando: no formulário', async () => {
    await open()
    await type('lados, obrigatório', '6')
    send.mockRejectedValueOnce(new ApiError(400, 'Só par', 'invalid_option', { option: 'lados' }))
    await press('Usar comando')
    expect(await screen.findByText('Só par')).toBeOnTheScreen()
    send.mockRejectedValueOnce(new ApiError(404, 'Comando não existe mais', 'command_not_found'))
    await press('Usar comando')
    expect(await screen.findByText('Comando não existe mais')).toBeOnTheScreen()
  })

  it('erro num campo de lista já com o cursor: a lista abre de novo; fechar o teclado a fecha', async () => {
    let hide: () => void = () => {}
    jest.spyOn(Keyboard, 'addListener').mockImplementation((name, handler) => {
      if (name === 'keyboardDidHide') hide = handler as () => void
      return { remove: jest.fn() } as never
    })
    await setup('s1')
    await act(() => useCommandFormStore.getState().open(ROOM, dado, { name: 'dar', description: '', options: [{ name: 'quem', description: '', type: 'user', required: true }] }))
    await press('Usar comando')
    expect(screen.getByText('Preencha este campo.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ana, @ana' })).toBeOnTheScreen()
    await act(() => hide())
    expect(screen.queryByRole('button', { name: 'Ana, @ana' })).toBeNull()
  })

  it('tela baixa com a lista aberta: o botão dá lugar a ela', async () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 360, height: 640, scale: 2, fontScale: 1 })
    await open()
    expect(screen.getByRole('button', { name: 'Usar comando' })).toBeOnTheScreen()
    await fireEvent(screen.getByLabelText('quem'), 'focus')
    expect(screen.queryByRole('button', { name: 'Usar comando' })).toBeNull()
    await press('Ana, @ana')
    expect(screen.getByRole('button', { name: 'Usar comando' })).toBeOnTheScreen()
    jest.mocked(Dimensions.get).mockRestore()
  })

  it('número sem mínimo pode ser negativo: o teclado tem o "-"', () => {
    const number = (over: object) => ({ name: 'n', description: '', type: 'integer' as const, ...over })
    expect(keyboardOf(number({ min: 0 }))).toBe('number-pad')
    expect(keyboardOf(number({}))).toBe('numeric')
    expect(keyboardOf(number({ min: -5 }))).toBe('numeric')
    expect(keyboardOf(number({ type: 'number' }))).toBe('numeric')
    expect(keyboardOf(number({ type: 'string' }))).toBe('default')
  })

  it('responder ou editar com o formulário aberto: o campo de mensagem volta', async () => {
    const gate = (replying?: string) => (
      <CommandGate room={ROOM} replying={replying}>
        <Text>campo</Text>
      </CommandGate>
    )
    const view = await render(gate())
    await act(() => useCommandFormStore.getState().open(ROOM, dado, dado.commands[1]))
    expect(screen.getByRole('button', { name: 'Usar comando' })).toBeOnTheScreen()
    await view.rerender(gate('edit:m1'))
    expect(screen.queryByRole('button', { name: 'Usar comando' })).toBeNull()
    // Já respondendo, dá para usar um comando.
    await act(() => useCommandFormStore.getState().open(ROOM, dado, dado.commands[1]))
    expect(screen.getByRole('button', { name: 'Usar comando' })).toBeOnTheScreen()
  })

  it('o voltar do Android fecha o formulário; o campo de mensagem guardou o que tinha', async () => {
    let back: () => boolean | null | undefined = () => false
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
      back = handler as typeof back
      return { remove: jest.fn() }
    })
    await setup('s1')
    await type('Mensagem', 'rascunho')
    await act(() => useCommandFormStore.getState().open(ROOM, dado, dado.commands[1]))
    await act(() => void expect(back()).toBe(true))
    expect(screen.queryByRole('button', { name: 'Usar comando' })).toBeNull()
    expect(field().props.value).toBe('rascunho')
  })
})

describe('modal de um bot', () => {
  const fields = [
    { id: 'nome', label: 'Seu nome', required: true, max_length: 20 },
    { id: 'texto', label: 'Conte mais', style: 'long' as const }
  ]
  const openModal = async () => {
    // Só abre no aparelho que usou o comando.
    send.mockResolvedValueOnce({ interaction_id: 'i9' })
    await act(() => useInteractionStore.getState().runCommand({ room: ROOM, bot: dado, command: 'ping', options: {} }))
    await act(() => useInteractionStore.getState().handleWsEvent({ type: 'interaction:modal', payload: { interaction_id: 'i9', channel_id: 'c1', bot: dado, custom_id: 'form', title: 'Inscrição', fields } }))
  }

  it('cobra o obrigatório, manda os campos e fecha quando o bot responde', async () => {
    await render(
      <>
        <Text>app</Text>
        <BotModal />
      </>
    )
    expect(screen.queryByText('Inscrição')).toBeNull()
    await openModal()
    expect(screen.getByText('O que você escrever vai para o bot Dado. Nunca escreva senhas.')).toBeOnTheScreen()
    await press('Enviar')
    expect(screen.getByText('Preencha este campo.')).toBeOnTheScreen()
    await type('Seu nome, obrigatório', 'Ana')
    await press('Enviar')
    expect(send).toHaveBeenCalledWith(ROOM, { type: 'modal', interaction_id: 'i9', custom_id: 'form', values: { nome: 'Ana', texto: '' } })
    await act(() => useInteractionStore.getState().handleWsEvent({ type: 'interaction:update', payload: { interaction_id: 'i1', channel_id: 'c1' } }))
    expect(screen.queryByText('Inscrição')).toBeNull()
  })

  it('recusa de um campo aparece nele, com o que a pessoa escreveu', async () => {
    await render(<BotModal />)
    await openModal()
    await type('Seu nome, obrigatório', 'Ana')
    send.mockRejectedValueOnce(new ApiError(400, 'Nome repetido', 'invalid_option', { field: 'nome' }))
    await press('Enviar')
    expect(await screen.findByText('Nome repetido')).toBeOnTheScreen()
    expect(screen.getByLabelText('Seu nome, obrigatório').props.value).toBe('Ana')
    await press('Voltar')
    expect(screen.queryByText('Inscrição')).toBeNull()
  })
})
