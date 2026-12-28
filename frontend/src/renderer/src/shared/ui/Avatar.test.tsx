import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Na renderização de servidor o zustand devolveria o estado inicial: o store
// fica vazio e vale o que o Avatar recebe.
const activityState = vi.hoisted(() => ({ background: false }))
vi.mock('../store/windowActivityStore', () => ({
  useInBackground: () => activityState.background
}))
vi.mock('../../features/profile/store/profileStore', async (orig) => {
  const real = await orig<typeof import('../../features/profile/store/profileStore')>()
  return {
    ...real,
    useUserLook: (_id: string | undefined, fallback: Parameters<typeof real.lookOf>[1]) =>
      real.lookOf(undefined, fallback)
  }
})
vi.mock('../lib/config', () => ({ API_BASE_URL: 'http://host/api' }))
import Avatar from './Avatar'

const gif = '/api/profile-media/a_d'

afterEach(() => {
  activityState.background = false
})

describe('Avatar dos bots', () => {
  // O avatar do bot vem do servidor (avatar_url): o Avatar não conhece UUID de bot.
  it('bot sem foto cai na inicial, como qualquer pessoa', () => {
    const html = renderToStaticMarkup(
      <Avatar userId="4d414553-5452-4f00-8000-000000000001" name="Maestro" size={32} />
    )
    expect(html).not.toContain('<img')
    expect(html).toContain('>M</div>')
  })

  it('a foto tem o fundo neutro atrás (o GIF do Maestro é transparente)', () => {
    const html = renderToStaticMarkup(
      <Avatar name="Maestro" size={32} avatarUrl="/api/bot-media/a_maestro" />
    )
    expect(html).toContain('src="http://host/api/bot-media/a_maestro/static"')
    expect(html).toMatch(/<img[^>]*class="[^"]*bg-accent/)
  })
})

describe('Avatar com moldura', () => {
  it('a foto só é baixada perto da tela (lista longa não pede todas de uma vez)', () => {
    const html = renderToStaticMarkup(
      <Avatar name="Ana" size={32} avatarUrl="/api/profile-media/x" />
    )
    expect(html).toMatch(/<img[^>]*loading="lazy"/)
  })

  it('foto de lista vem pequena; a do cartão, inteira', () => {
    const src = (size: number): string =>
      renderToStaticMarkup(<Avatar name="Ana" size={size} avatarUrl="/api/profile-media/x" />)
    expect(src(32)).toContain('/api/profile-media/x?size=96"')
    expect(src(48)).toContain('/api/profile-media/x?size=96"')
    expect(src(80)).toContain('/api/profile-media/x"')
  })

  it('foto GIF numa lista: só o quadro parado (o GIF inteiro só baixa com o mouse na linha)', () => {
    const html = renderToStaticMarkup(<Avatar name="Ana" size={32} avatarUrl={gif} />)
    expect(html).toContain('/a_d/static?size=96"')
    expect(html).not.toContain('/a_d"')
  })

  it('sem moldura não desenha nada a mais', () => {
    const html = renderToStaticMarkup(<Avatar name="Mugis" size={32} />)
    expect(html).not.toContain('data-decoration')
  })

  it('a moldura fica por cima, 1,25× maior e centralizada', () => {
    const html = renderToStaticMarkup(
      <Avatar name="Mugis" size={32} decorationUrl="/api/profile-media/d" />
    )
    expect(html).toContain('data-decoration')
    expect(html).toContain('width:40px')
    expect(html).toContain('left:-4px')
    expect(html).toContain('pointer-events-none')
  })

  it('moldura GIF numa lista: só o quadro parado até o hover', () => {
    const html = renderToStaticMarkup(<Avatar name="Mugis" size={32} decorationUrl={gif} />)
    expect(html).toContain('/a_d/static')
    expect(html).not.toContain('/a_d"')
    expect(html).toMatch(/<img data-decoration[^>]*loading="lazy"/)
  })

  it('com a linha ativa (hover/foco) monta a moldura animada', () => {
    const html = renderToStaticMarkup(<Avatar name="Mugis" size={32} decorationUrl={gif} active />)
    expect(html).toContain('/a_d"')
  })

  it("animate='always' anima a moldura direto", () => {
    const html = renderToStaticMarkup(
      <Avatar name="Mugis" size={32} decorationUrl={gif} animate="always" />
    )
    expect(html).toContain('/a_d"')
    expect(html).not.toContain('/a_d/static')
  })

  it('app em segundo plano congela avatar GIF e moldura animada em /static mesmo com animate="always"', () => {
    activityState.background = true
    const html = renderToStaticMarkup(
      <Avatar name="Mugis" size={32} avatarUrl={gif} decorationUrl={gif} animate="always" />
    )
    expect(html).toContain('/a_d/static"')
    expect(html).not.toContain('/a_d"')
  })

  it('indicador de fala (speaking) sem moldura fica em volta do avatar', () => {
    const html = renderToStaticMarkup(<Avatar name="Mugis" size={32} speaking />)
    expect(html).toContain('data-speaking-ring')
    expect(html).toContain('inset-0')
    expect(html).toContain('ring-2 ring-success')
  })

  it('indicador de fala (speaking) com moldura fica em volta da moldura para ela não tampar o círculo', () => {
    const html = renderToStaticMarkup(
      <Avatar name="Mugis" size={32} decorationUrl="/api/profile-media/d" speaking />
    )
    expect(html).toContain('data-speaking-ring')
    expect(html).toContain('width:40px')
    expect(html).toContain('left:-4px')
    expect(html).toContain('ring-2 ring-success')
  })

  it('reconhece ring-success passado por className e extrai para o anel da moldura', () => {
    const html = renderToStaticMarkup(
      <Avatar
        name="Mugis"
        size={96}
        decorationUrl="/api/profile-media/d"
        className="rounded-full ring-4 ring-success"
      />
    )
    expect(html).toContain('data-speaking-ring')
    expect(html).toContain('width:120px')
    expect(html).toContain('left:-12px')
    expect(html).toContain('ring-4 ring-success')
    expect(html).not.toMatch(/class="[^"]*ring-success[^"]*"[^>]*data-speaking-ring/)
  })
})
