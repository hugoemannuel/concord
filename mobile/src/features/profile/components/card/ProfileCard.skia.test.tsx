import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ProfileTheme } from '../../lib/profileTheme'
import type { ProfileData } from '../../lib/profileTypes'
import { useEffectPicture } from '../../hooks/useEffectPicture'
import { ProfileCard } from './ProfileCard'

// As camadas do cartão ficam ocultas do leitor de tela de propósito: os testes as procuram assim mesmo.
const HIDDEN = { includeHiddenElements: true } as const

jest.mock('../../hooks/useEffectPicture', () => ({ useEffectPicture: jest.fn() }))

const card = (theme?: Partial<ProfileTheme>): ProfileData => ({ id: 'u1', username: 'ana', display_name: 'Ana', profile_theme: theme })
const layout = (width: number, height: number) =>
  fireEvent(screen.getByTestId('profile-card'), 'layout', { nativeEvent: { layout: { width, height } } })
const frame = () => screen.queryByTestId('card-frame-background', HIDDEN) ?? screen.queryByTestId('card-frame-border', HIDDEN)
const effect = () => screen.queryByTestId('card-effect', HIDDEN)

describe('ProfileCard: fundo, borda e efeito do tema (Skia)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useEffectPicture).mockReturnValue({ value: {} } as never)
  })

  it('tema padrão: nenhum canvas, nem depois de medir', async () => {
    await render(<ProfileCard profile={card()} />)
    await layout(300, 500)
    expect(frame()).toBeNull()
    expect(effect()).toBeNull()
  })

  it('degradê: o quadro só aparece depois de medir e assume o fundo e a borda', async () => {
    await render(<ProfileCard profile={card({ background: 'gradient', background_colors: ['#1e1b4b', '#0b1020'] })} />)
    expect(frame()).toBeNull()
    await layout(300, 500)
    expect(frame()).toBeOnTheScreen()
    expect(screen.getByTestId('profile-card')).toHaveStyle({ backgroundColor: 'transparent', borderWidth: 0 })
  })

  it('borda em degradê com fundo sólido: o fundo continua sendo o do React Native', async () => {
    const theme = { background: 'solid', background_colors: ['#112233'], border: 'gradient', border_colors: ['#111111', '#222222'] }
    await render(<ProfileCard profile={card(theme)} />)
    await layout(300, 500)
    expect(frame()).toBeOnTheScreen()
    expect(screen.getByTestId('profile-card')).toHaveStyle({ backgroundColor: '#112233', borderWidth: 0 })
  })

  it('cor sólida e neon seguem nos estilos do React Native, sem canvas', async () => {
    const theme = { background: 'solid', background_colors: ['#1e1b4b'], border: 'neon', border_colors: ['#ec4899'], border_width: 3 }
    await render(<ProfileCard profile={card(theme)} />)
    await layout(300, 500)
    expect(frame()).toBeNull()
    expect(screen.getByTestId('profile-card')).toHaveStyle({ backgroundColor: '#1e1b4b', borderColor: '#ec4899', borderWidth: 3 })
  })

  it('efeito: só monta depois de medir e acompanha o tamanho novo (teclado, rotação)', async () => {
    await render(<ProfileCard profile={card({ effect: 'fire' })} />)
    expect(effect()).toBeNull()
    expect(useEffectPicture).not.toHaveBeenCalled()
    await layout(300, 500)
    expect(effect()).toBeOnTheScreen()
    expect(jest.mocked(useEffectPicture).mock.calls.at(-1)).toEqual([expect.objectContaining({ id: 'fire', params: expect.objectContaining({ color: '#ff7a1a' }) }), 300, 500, 'run'])
    await layout(280, 520)
    expect(jest.mocked(useEffectPicture).mock.calls.at(-1)?.slice(1, 3)).toEqual([280, 520])
  })

  it('efeito só no banner, meio transparente: a camada fica na altura da faixa', async () => {
    await render(<ProfileCard profile={card({ effect: 'fire', effect_area: 'banner', effect_opacity: 40 })} />)
    await layout(300, 500)
    expect(jest.mocked(useEffectPicture).mock.calls.at(-1)?.slice(1, 3)).toEqual([300, 108])
    expect(effect()).toHaveStyle({ bottom: 392, opacity: 0.4 })
  })

  it('neon: brilha em volta do cartão, sem cobrir nada dele', async () => {
    await render(<ProfileCard profile={card({ border: 'neon', border_colors: ['#ec4899'] })} />)
    expect(screen.getByTestId('card-glow-pulse', HIDDEN)).toHaveStyle({ boxShadow: expect.stringContaining('#ec4899') })
    expect(screen.getByTestId('card-glow', HIDDEN).props.pointerEvents).toBe('none')
  })

  it.each(['none', 'fogos', 'toString'])('efeito "%s": nenhum canvas', async (id) => {
    await render(<ProfileCard profile={card({ effect: id })} />)
    await layout(300, 500)
    expect(effect()).toBeNull()
    expect(useEffectPicture).not.toHaveBeenCalled()
  })

  // Defeito achado no aparelho: o banner cobria a borda no topo. O fundo fica atrás do conteúdo e a borda por cima.
  it('fundo atrás do conteúdo, borda por cima do banner e efeito por cima de tudo', async () => {
    await render(<ProfileCard profile={card({ background: 'pride', border: 'rainbow', effect: 'rain' })} />)
    await layout(300, 500)
    const ids = (screen.getByTestId('profile-card').children as { props: { testID?: string } }[]).map((c) => c.props.testID)
    expect(ids[0]).toBe('card-frame-background')
    expect(ids.slice(-2)).toEqual(['card-frame-border', 'card-effect'])
  })

  it('só borda em degradê: monta só a camada da borda; só fundo: só a do fundo', async () => {
    const { rerender } = await render(<ProfileCard profile={card({ border: 'gradient', border_colors: ['#111111', '#222222'] })} />)
    await layout(300, 500)
    expect(screen.queryByTestId('card-frame-border', HIDDEN)).toBeOnTheScreen()
    expect(screen.queryByTestId('card-frame-background', HIDDEN)).toBeNull()
    await rerender(<ProfileCard profile={card({ background: 'pride' })} />)
    expect(screen.queryByTestId('card-frame-background', HIDDEN)).toBeOnTheScreen()
    expect(screen.queryByTestId('card-frame-border', HIDDEN)).toBeNull()
  })

  // Achado na revisão: ao medir, a borda do React Native saía e o conteúdo crescia 2 a 12 dp (um pulo visível).
  it('o conteúdo não pula quando o quadro do Skia assume a borda: o padding ocupa o lugar dela', async () => {
    const theme = { border: 'gradient', border_colors: ['#111111', '#222222'], border_width: 5 }
    await render(<ProfileCard profile={card(theme)} />)
    expect(screen.getByTestId('profile-card')).toHaveStyle({ borderWidth: 5 })
    await layout(300, 500)
    expect(screen.getByTestId('profile-card')).toHaveStyle({ borderWidth: 0, padding: 5 })
  })

  it('medir de novo com o mesmo tamanho não refaz nada', async () => {
    await render(<ProfileCard profile={card({ effect: 'snow' })} />)
    await layout(300, 500)
    const calls = jest.mocked(useEffectPicture).mock.calls.length
    await layout(300, 500)
    expect(jest.mocked(useEffectPicture).mock.calls.length).toBe(calls)
  })
})
