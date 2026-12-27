import { fireEvent, render, screen } from '@testing-library/react-native'
import { colors } from '../../../shared/theme/tokens'
import type { Server } from '../api/servers'
import { ServerRail } from './ServerRail'

const servers: Server[] = [
  { id: 's1', name: 'BH RX', owner_id: 'u' },
  { id: 's2', name: 'Stations', owner_id: 'u' }
]

describe('ServerRail', () => {
  it('mostra as DMs no topo e um botão por servidor', async () => {
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} />)
    expect(screen.getByRole('button', { name: 'Mensagens diretas' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'BH RX' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Stations' })).toBeOnTheScreen()
  })

  it('tocar num servidor seleciona ele; tocar nas DMs seleciona null', async () => {
    const onSelect = jest.fn()
    await render(<ServerRail servers={servers} selectedId="s1" onSelect={onSelect} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Stations' }))
    expect(onSelect).toHaveBeenLastCalledWith('s2')
    await fireEvent.press(screen.getByRole('button', { name: 'Mensagens diretas' }))
    expect(onSelect).toHaveBeenLastCalledWith(null)
  })

  it('selo vermelho com o total de DMs não lidas no ícone de DMs', async () => {
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} dmUnread={5} />)
    expect(screen.getByLabelText('5 mensagens não lidas')).toBeOnTheScreen()
  })

  it('sem DMs não lidas não há selo', async () => {
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} dmUnread={0} />)
    expect(screen.queryByLabelText(/não lida/)).toBeNull()
  })

  it('ponto branco só nos servidores com mensagem não lida', async () => {
    await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} unreadServers={{ s2: 3 }} />)
    expect(screen.getAllByLabelText('Mensagens não lidas')).toHaveLength(1)
  })

  it('anuncia qual está selecionado', async () => {
    await render(<ServerRail servers={servers} selectedId="s2" onSelect={() => {}} />)
    expect(screen.getByRole('button', { name: 'Stations' })).toBeSelected()
    expect(screen.getByRole('button', { name: 'BH RX' })).not.toBeSelected()
  })

  it('o diamante de Melhorias fica logo abaixo das DMs, antes dos servidores (como na web)', async () => {
    const { toJSON } = await render(<ServerRail servers={servers} selectedId={null} onSelect={() => {}} onOpenHub={() => {}} />)
    const labels = JSON.stringify(toJSON()).match(/"accessibilityLabel":"(Mensagens diretas|Melhorias|BH RX|Stations)"/g)
    expect(labels?.map((l) => l.split('"')[3])).toEqual(['Mensagens diretas', 'Melhorias', 'BH RX', 'Stations'])
  })

  it('logo abaixo das DMs, quem te mandou mensagem não lida: foto e quantidade', async () => {
    const onOpenDm = jest.fn()
    const dms = [{ id: 'c1', title: 'Ana', type: 'dm' as const, avatarUrl: null, unread: 3 }]
    const { toJSON } = await render(
      <ServerRail servers={servers} selectedId="s1" onSelect={() => {}} dms={dms} onOpenDm={onOpenDm} />
    )
    const dm = screen.getByRole('button', { name: 'Ana, 3 mensagens não lidas' })
    expect(screen.getByLabelText('3 mensagens não lidas')).toBeOnTheScreen()
    const labels = JSON.stringify(toJSON()).match(/"accessibilityLabel":"(Mensagens diretas|Ana, 3 mensagens não lidas|BH RX)"/g)
    expect(labels?.map((l) => l.split('"')[3])).toEqual(['Mensagens diretas', 'Ana, 3 mensagens não lidas', 'BH RX'])
    await fireEvent.press(dm)
    expect(onOpenDm).toHaveBeenCalledWith(dms[0])
  })

  it('em chamada privada: contorno e selo de voz, mesmo sem não lida (#921)', async () => {
    const dms = [{ id: 'c1', title: 'Ana', type: 'dm' as const, avatarUrl: null, unread: 0, inCall: true }]
    await render(<ServerRail servers={servers} selectedId="s1" onSelect={() => {}} dms={dms} />)
    expect(screen.getByRole('button', { name: 'Ana, em chamada' })).toBeOnTheScreen()
    expect(screen.getByTestId('rail-call-ring', { includeHiddenElements: true })).toHaveStyle({ borderColor: colors.green })
    expect(screen.getByTestId('rail-call-badge', { includeHiddenElements: true })).toHaveStyle({ backgroundColor: colors.greenStrong })
    expect(screen.queryByLabelText(/não lida/)).toBeNull()
  })

  it('em chamada e com não lidas: um item só, com os dois selos', async () => {
    const dms = [{ id: 'c1', title: 'Ana', type: 'dm' as const, avatarUrl: null, unread: 2, inCall: true }]
    await render(<ServerRail servers={servers} selectedId="s1" onSelect={() => {}} dms={dms} />)
    expect(screen.getAllByRole('button', { name: /^Ana/ })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Ana, em chamada, 2 mensagens não lidas' })).toBeOnTheScreen()
    expect(screen.getByTestId('rail-call-badge', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByLabelText('2 mensagens não lidas')).toBeOnTheScreen()
  })

  it('só não lida: sem contorno nem selo de voz', async () => {
    const dms = [{ id: 'c1', title: 'Ana', type: 'dm' as const, avatarUrl: null, unread: 1 }]
    await render(<ServerRail servers={servers} selectedId="s1" onSelect={() => {}} dms={dms} />)
    expect(screen.queryByTestId('rail-call-ring', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('rail-call-badge', { includeHiddenElements: true })).toBeNull()
  })

  it('o "+" no fim abre criar ou entrar', async () => {
    const onAddServer = jest.fn()
    await render(<ServerRail servers={[]} selectedId={null} onSelect={() => {}} onAddServer={onAddServer} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar um servidor' }))
    expect(onAddServer).toHaveBeenCalled()
  })

  // Pedido do dono no teste do APK: os ícones em GIF ficavam parados no trilho.
  it('ícone em GIF anima no trilho (não pede o quadro parado)', async () => {
    await render(<ServerRail servers={[{ id: 's3', name: 'Bob', owner_id: 'u', icon_url: '/server-icons/a_bob.gif' }]} selectedId={null} onSelect={() => {}} />)
    expect(screen.getByLabelText('Foto de Bob').props.source.uri).toMatch(/a_bob\.gif$/)
  })
})
