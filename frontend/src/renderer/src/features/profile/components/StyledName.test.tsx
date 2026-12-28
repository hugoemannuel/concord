import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NameStyle } from '../lib/nameStyle'

// O componente importa CSS (sem efeito no vitest). O store é mockado: na
// renderização de servidor o zustand devolveria sempre o estado inicial.
vi.mock('../../../assets/nameStyle.css', () => ({}))
const profiles: Record<string, { name_style?: NameStyle }> = {}
vi.mock('../store/profileStore', () => ({
  useProfileStore: (select: (s: { profiles: typeof profiles }) => unknown) => select({ profiles })
}))
import { rolePaint } from '../../servers/lib/rolePaint'
import StyledName from './StyledName'

const GRADIENT = rolePaint({ color: 0x5865f2, color_style: 'gradient', color_secondary: 0xeb459e })

beforeEach(() => {
  for (const key of Object.keys(profiles)) delete profiles[key]
})

describe('StyledName', () => {
  it('sem estilo mostra só o nome', () => {
    expect(renderToStaticMarkup(<StyledName name="Mugis" />)).toBe('<span>Mugis</span>')
  })
  it('usa o estilo recebido', () => {
    const html = renderToStaticMarkup(
      <StyledName name="Mugis" style={{ font: 'bit8', effect: 'neon', colors: ['#00ffaa'] }} />
    )
    expect(html).toContain('Press Start 2P')
    expect(html).toContain('#00ffaa')
  })
  it('o perfil ao vivo ganha do estilo recebido', () => {
    profiles.u1 = { name_style: { font: 'tempo', effect: 'solid', colors: [] } }
    const html = renderToStaticMarkup(
      <StyledName name="Mugis" userId="u1" style={{ font: 'bit8', effect: 'solid', colors: [] }} />
    )
    expect(html).toContain('Bitter')
    expect(html).not.toContain('Press Start')
  })
  it('style null = apelido em uso: ignora até o perfil ao vivo', () => {
    profiles.u1 = { name_style: { font: 'tempo', effect: 'solid', colors: [] } }
    const html = renderToStaticMarkup(<StyledName name="Apelido" userId="u1" style={null} />)
    expect(html).toBe('<span>Apelido</span>')
  })
  it('sem perfil conhecido cai no estilo recebido', () => {
    const html = renderToStaticMarkup(
      <StyledName name="Mugis" userId="u2" style={{ font: 'bit8', effect: 'solid', colors: [] }} />
    )
    expect(html).toContain('Press Start 2P')
  })
  it('anima com classe e junta a classe de fora', () => {
    const html = renderToStaticMarkup(
      <StyledName
        name="Mugis"
        className="font-bold"
        style={{ font: 'default', effect: 'rainbow', colors: [] }}
      />
    )
    expect(html).toContain('class="font-bold name-rainbow"')
    // A cópia que aparece e some por cima, no lugar de redesenhar o nome a cada quadro.
    expect(html).toContain('data-text="Mugis"')
  })
  it('glitch leva o texto em data-text (cópia desenhada pelo CSS)', () => {
    const html = renderToStaticMarkup(
      <StyledName name="Mugis" style={{ font: 'default', effect: 'glitch', colors: [] }} />
    )
    expect(html).toContain('data-text="Mugis"')
    expect(html).toContain('name-glitch')
  })
  it('onda separa as letras e mantém o nome acessível', () => {
    const html = renderToStaticMarkup(
      <StyledName name="Oi👍🏽" style={{ font: 'default', effect: 'wave', colors: [] }} />
    )
    expect(html).toContain('<span class="sr-only">Oi👍🏽</span>')
    expect(html.match(/name-wave-ch/g)).toHaveLength(3)
    expect(html).toContain('--i:2')
  })
  it('digitando anima em passos do tamanho do nome', () => {
    const html = renderToStaticMarkup(
      <StyledName name="Mugis" style={{ font: 'default', effect: 'typewriter', colors: [] }} />
    )
    expect(html).toContain('--name-steps:5')
    expect(html).toContain('<span class="name-type-window"><span>Mugis</span></span>')
  })
  it('fonte própria deixa espaço no fim do nome (a última letra não é cortada pelo truncate)', () => {
    const html = renderToStaticMarkup(
      <StyledName name="Mugis" style={{ font: 'elegant', effect: 'solid', colors: [] }} />
    )
    expect(html).toContain('padding-inline-end:0.2em')
  })
  it('onda também deixa o espaço no fim', () => {
    const html = renderToStaticMarkup(
      <StyledName name="Mugis" style={{ font: 'gothic', effect: 'wave', colors: [] }} />
    )
    expect(html).toContain('padding-inline-end:0.2em')
  })
  it('degradê do cargo entra no nome sem estilo próprio, com a fonte da pessoa', () => {
    const html = renderToStaticMarkup(
      <StyledName
        name="Mugis"
        rolePaint={GRADIENT}
        style={{ font: 'bit8', effect: 'solid', colors: [] }}
      />
    )
    expect(html).toContain('role-paint')
    expect(html).toContain('--role-dark')
    expect(html).toContain('Press Start 2P')
  })
  it('estilo da pessoa com cor ou efeito ganha do degradê do cargo', () => {
    for (const style of [
      { font: 'default', effect: 'solid', colors: ['#00ffaa'] },
      { font: 'default', effect: 'gradient', colors: ['#00ffaa', '#aa00ff'] },
      { font: 'default', effect: 'pulse', colors: [] }
    ]) {
      const html = renderToStaticMarkup(
        <StyledName name="Mugis" rolePaint={GRADIENT} style={style} />
      )
      expect(html).not.toContain('role-')
    }
  })
  it('cor lisa do cargo é herdada, como sempre: o nome não muda', () => {
    const html = renderToStaticMarkup(
      <StyledName name="Mugis" rolePaint={rolePaint({ color: 0xff0000 })} />
    )
    expect(html).toBe('<span>Mugis</span>')
  })
  it('nome padrão continua sem espaço extra', () => {
    expect(renderToStaticMarkup(<StyledName name="Mugis" />)).not.toContain('padding')
  })
})
