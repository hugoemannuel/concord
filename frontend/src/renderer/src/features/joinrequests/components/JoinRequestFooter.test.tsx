import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import JoinRequestFooter from './JoinRequestFooter'

const noop = (): void => {}
const render = (view: Parameters<typeof JoinRequestFooter>[0]['view']): string =>
  renderToStaticMarkup(<JoinRequestFooter view={view} busy={false} onRequest={noop} onCancel={noop} />)

describe('JoinRequestFooter', () => {
  it('pode pedir: o botão principal claro', () => {
    const html = render({ kind: 'request' })
    expect(html).toContain('Pedir para entrar')
    expect(html).toContain('bg-[var(--text-strong)]')
    expect(html).not.toContain('bg-brand')
  })

  it('pendente: o aviso e o cancelar', () => {
    const html = render({ kind: 'pending' })
    expect(html).toContain('Pedido enviado')
    expect(html).toContain('Cancelar pedido')
  })

  it('recusado: só o texto', () => {
    const html = render({ kind: 'declined', text: 'Pedido recusado. Você pode pedir de novo em 3 h.' })
    expect(html).toContain('Você pode pedir de novo em 3 h.')
    expect(html).not.toContain('<button')
  })

  it('nada a fazer: não desenha nada', () => {
    expect(render(null)).toBe('')
  })
})
