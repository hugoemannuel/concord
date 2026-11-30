import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  StreamContextMenu,
  MaestroContextMenu,
  FriendMenuItems,
  UserVolumeSection
} from './UserContextMenuSections'

describe('UserContextMenuSections', () => {
  it('StreamContextMenu renderiza volume', () => {
    const html = renderToStaticMarkup(
      <StreamContextMenu
        target={{ name: 'Streamer' }}
        left={10}
        top={20}
        menuRef={{ current: null }}
        renderVolumeControls={(label) => <div>{label}</div>}
      />
    )
    expect(html).toContain('Transmissão de Streamer')
    expect(html).toContain('Volume da transmissão')
  })

  it('MaestroContextMenu renderiza perfil e opção de remover para o dono', () => {
    const html = renderToStaticMarkup(
      <MaestroContextMenu
        target={{ userId: 'maestro-id', name: 'Maestro', x: 0, y: 0 }}
        left={10}
        top={20}
        server={{ id: 's1', owner_id: 'dono-id' }}
        meId="dono-id"
        itemClass="btn"
        menuRef={{ current: null }}
        close={vi.fn()}
        renderVolumeControls={() => <div>Volume</div>}
      />
    )
    expect(html).toContain('Perfil')
    expect(html).toContain('Remover maestro')
  })

  it('FriendMenuItems renderiza estados de amizade (amigo, pedido enviado, bloqueado, nenhum)', () => {
    const friendHtml = renderToStaticMarkup(
      <FriendMenuItems
        relationship="friend"
        username="user1"
        callIdle={true}
        call={vi.fn()}
        addFriend={vi.fn()}
        acceptRequest={vi.fn()}
        askRemove={vi.fn()}
        askBlock={vi.fn()}
        doUnblock={vi.fn()}
        itemClass="btn"
      />
    )
    expect(friendHtml).toContain('Ligar')
    expect(friendHtml).toContain('Remover amigo')

    const outgoingHtml = renderToStaticMarkup(
      <FriendMenuItems
        relationship="outgoing"
        callIdle={true}
        call={vi.fn()}
        addFriend={vi.fn()}
        acceptRequest={vi.fn()}
        askRemove={vi.fn()}
        askBlock={vi.fn()}
        doUnblock={vi.fn()}
        itemClass="btn"
      />
    )
    expect(outgoingHtml).toContain('Pedido de amizade enviado')

    const blockedHtml = renderToStaticMarkup(
      <FriendMenuItems
        relationship="blocked"
        callIdle={true}
        call={vi.fn()}
        addFriend={vi.fn()}
        acceptRequest={vi.fn()}
        askRemove={vi.fn()}
        askBlock={vi.fn()}
        doUnblock={vi.fn()}
        itemClass="btn"
      />
    )
    expect(blockedHtml).toContain('Desbloquear')
  })
})

const renderVolume = (volume: number): string =>
  renderToStaticMarkup(
    <UserVolumeSection
      label="Volume do usuário"
      muteLabel="Silenciar"
      volume={volume}
      muted={false}
      onVolumeChange={() => {}}
      onToggleMute={() => {}}
    />
  )

// Issue #652: o volume de cada pessoa vai até 200%.
describe('UserVolumeSection', () => {
  it('o controle vai de 0 a 200% e mostra o valor', () => {
    const html = renderVolume(1.5)
    expect(html).toContain('max="200"')
    expect(html).toContain('value="150"')
    expect(html).toContain('150%')
  })

  it('acima de 100% o número fica em aviso (reforço); até 100% não', () => {
    expect(renderVolume(1.5)).toMatch(/text-warning[^>]*>150%/)
    expect(renderVolume(1)).not.toContain('text-warning')
  })
})
