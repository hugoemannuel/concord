import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Role } from '../lib/permissions'
import RoleIcon from './RoleIcon'

const render = (extra?: Partial<Role>): string =>
  renderToStaticMarkup(
    <RoleIcon
      role={extra && ({ id: 'r1', name: 'Artistas', color: null, position: 1, ...extra } as Role)}
    />
  )

describe('RoleIcon', () => {
  it('sem cargo ou sem ícone, nada', () => {
    expect(render()).toBe('')
    expect(render({ icon_url: null, icon_emoji: null })).toBe('')
  })

  it('imagem: o leitor de tela lê o nome do cargo, uma vez só', () => {
    const html = render({ icon_url: '/api/role-icons/x' })
    expect(html).toContain('role="img" aria-label="Cargo: Artistas"')
    expect(html).toMatch(/<img src="[^"]*\/api\/role-icons\/x" alt=""/)
  })

  it('emoji no lugar da imagem', () => {
    const html = render({ icon_emoji: '\u{1F3A8}' })
    expect(html).toContain('\u{1F3A8}')
    expect(html).not.toContain('<img')
  })

  it('alcança pelo teclado (o foco mostra o nome do cargo)', () => {
    expect(render({ icon_emoji: '\u{1F3A8}' })).toContain('tabindex="0"')
  })
})
