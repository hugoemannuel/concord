import { fireEvent, render, screen } from '@testing-library/react-native'
import type { PublishForm } from '../hooks/usePublishForm'
import { defaultDraft } from '../lib/publishForm'
import { PublishFields } from './PublishSheet'

const servers = [{ id: 'toca', name: 'Toca', owner_id: 'ana' }, { id: 'cla', name: 'Clã', owner_id: 'bia' }]

const make = (over: Partial<PublishForm['draft']> = {}, rest: Partial<PublishForm> = {}): PublishForm => ({
  draft: { ...defaultDraft(new Date(), 'toca'), channelId: 'c1', teamSize: 5, ...over },
  set: jest.fn(),
  voiceChannels: [{ id: 'c1', name: 'Jogatina' } as PublishForm['voiceChannels'][number]],
  textChannels: [{ id: 't1', name: 'geral' } as PublishForm['textChannels'][number], { id: 't2', name: 'jogos' } as PublishForm['textChannels'][number]],
  error: null,
  sending: false,
  submit: jest.fn(),
  ...rest
})

describe('PublishFields', () => {
  it('vagas: quantas sobram e os passos mudam o rascunho dentro dos limites', async () => {
    const form = make({ filled: 1 })
    await render(<PublishFields form={form} servers={servers} />)
    expect(screen.getByText('Sobram 3 para outros servidores.', { exact: false })).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Aumentar já temos'))
    expect(form.set).toHaveBeenLastCalledWith(expect.objectContaining({ filled: 2 }))
    await fireEvent.press(screen.getByLabelText('Diminuir tamanho'))
    expect(form.set).toHaveBeenLastCalledWith(expect.objectContaining({ teamSize: 4 }))
    await fireEvent.changeText(screen.getByLabelText('Horário'), '2137')
    expect(form.set).toHaveBeenLastCalledWith(expect.objectContaining({ time: '21:37' }))
    await fireEvent.press(screen.getByLabelText('# jogos'))
    expect(form.set).toHaveBeenLastCalledWith(expect.objectContaining({ postChannelId: 't2' }))
    await fireEvent.press(screen.getByLabelText('Amanhã'))
    expect(form.set).toHaveBeenCalled()
  })

  it('trocar para duelo e de servidor limpa a call', async () => {
    const form = make()
    await render(<PublishFields form={form} servers={servers} />)
    expect(screen.getByRole('radio', { name: 'Completar o time' })).toBeChecked()
    expect(screen.getByText('Outro servidor aceita e joga contra o nosso.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Lançar um desafio'))
    expect(form.set).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'duelo', filled: 0 }))
    await fireEvent.press(screen.getByLabelText('Clã'))
    expect(form.set).toHaveBeenLastCalledWith(expect.objectContaining({ serverId: 'cla', channelId: '', postChannelId: '' }))
  })

  it('duelo sem call e com erro', async () => {
    await render(<PublishFields form={make({ kind: 'duelo', teamSize: 3 }, { voiceChannels: [], error: 'Escolha a call da partida.' })} servers={servers} />)
    expect(screen.getByText('Jogadores por lado')).toBeOnTheScreen()
    expect(screen.queryByText('Já temos')).toBeNull()
    expect(screen.getByText('Nenhuma call neste servidor.')).toBeOnTheScreen()
    expect(screen.getByText('Escolha a call da partida.')).toBeOnTheScreen()
  })
})

