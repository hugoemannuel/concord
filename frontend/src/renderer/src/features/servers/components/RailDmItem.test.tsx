import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import RailDmItem from './RailDmItem'

const item = (unread: number): string =>
  renderToStaticMarkup(
    <RailDmItem name="Ana" unread={unread} onOpen={vi.fn()}>
      <span data-testid="avatar" />
    </RailDmItem>
  )

describe('DM não lida no trilho', () => {
  it('mostra o avatar e a quantidade de mensagens', () => {
    const html = item(3)
    expect(html).toContain('data-testid="avatar"')
    expect(html).toContain('>3</span>')
  })

  it('o botão diz quem mandou e quantas mensagens (leitor de tela e dica do mouse)', () => {
    const html = item(1)
    expect(html).toContain('aria-label="Ana, 1 mensagem não lida"')
    expect(html).toContain('title="Ana, 1 mensagem não lida"')
  })

  it('em chamada: selo de voz verde, sem o selo de mensagens quando não há nenhuma', () => {
    const html = renderToStaticMarkup(
      <RailDmItem name="Ana" unread={0} inCall onOpen={vi.fn()}>
        <span />
      </RailDmItem>
    )
    expect(html).toContain('aria-label="Ana, em chamada"')
    expect(html).toContain('data-voice="mine"')
    expect(html).not.toContain('bg-danger')
    expect(item(2)).not.toContain('data-voice')
  })

  it('muitas mensagens viram 99+', () => {
    expect(item(150)).toContain('>99+</span>')
  })

  it('usa o indicador lateral padronizado', () => {
    const html = item(1)
    expect(html).toContain('group/rail-item')
    expect(html).toContain('data-rail-indicator')
    expect(html).toContain('-left-3')
    expect(html).toContain('w-1')
    expect(html).toContain('group-hover/rail-item:h-5')
  })
})
