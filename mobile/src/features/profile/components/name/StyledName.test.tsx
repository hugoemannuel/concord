import { act, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { useNameMotionStore } from '../../hooks/nameClock'
import { colors } from '../../../../shared/theme/tokens'
import { NAME_EFFECTS, resolveNameStyle } from '../../lib/nameStyle'
import { useNameFontStore } from '../../store/nameFontStore'
import { useNameStyleStore } from '../../store/nameStyleStore'
import { StyledName } from './StyledName'

jest.mock('expo-font', () => ({ isLoaded: jest.fn(() => false), loadAsync: jest.fn(() => Promise.resolve()) }))

const styleOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style)
const base = { color: '#ffffff', fontSize: 16, flex: 1 }

describe('StyledName', () => {
  beforeEach(() => {
    useNameStyleStore.getState().reset()
    useNameFontStore.setState({ ready: {} })
    useNameMotionStore.setState({ active: true, reduce: false })
  })

  it('sem estilo é o texto de sempre, com a cor de quem está em volta', async () => {
    await render(<StyledName name="Ana" style={base} />)
    expect(styleOf('Ana')).toMatchObject(base)
  })

  // Regressão: no chat, quem não tinha cor de cargo ficava com o nome preto no fundo escuro.
  it('sem cor nenhuma usa a do tema, nunca o preto do Android', async () => {
    await render(<StyledName name="Ana" style={{ fontSize: 16 }} />)
    expect(styleOf('Ana').color).toBe(colors.textStrong)
  })

  it('a fonte escolhida entra quando termina de carregar', async () => {
    await render(<StyledName name="Ana" nameStyle={{ font: 'sakura' }} style={base} />)
    await act(async () => {})
    expect(styleOf('Ana').fontFamily).toBe('nome-sakura')
  })

  it('degradê pinta letra por letra sem mudar o texto', async () => {
    await render(<StyledName name="Ana" nameStyle={{ effect: 'gradient', colors: ['#ff0000', '#0000ff'] }} style={base} />)
    expect(screen.getByText('Ana')).toBeOnTheScreen()
    expect(StyleSheet.flatten(screen.getByText('A').props.style).color).toBe('#ff0000')
    expect(StyleSheet.flatten(screen.getByText('a').props.style).color).toBe('#0000ff')
  })

  it.each(NAME_EFFECTS.map((e) => e.id))('%s: o leitor de tela lê o nome uma vez só', async (effect) => {
    const { colors } = resolveNameStyle({ effect, colors: ['#ff0000', '#0000ff'] })
    await render(<StyledName name="Ana Bia" nameStyle={{ effect, colors }} style={base} />)
    const read = [...screen.queryAllByText('Ana Bia'), ...screen.queryAllByLabelText('Ana Bia')]
    expect(read).toHaveLength(1)
  })

  it('com "Remover animações", o efeito que só se mexe vira o nome parado', async () => {
    await render(<StyledName name="Ana" nameStyle={{ effect: 'wave', colors: ['#00ff00'] }} style={base} />)
    await act(async () => useNameMotionStore.setState({ reduce: true }))
    expect(styleOf('Ana')).toMatchObject({ color: '#00ff00', flex: 1 })
  })

  it('o estilo mais novo da pessoa ganha do que veio junto; com apelido não há estilo', async () => {
    useNameStyleStore.getState().put('u1', { effect: 'solid', colors: ['#00ff00'] })
    const view = await render(<StyledName name="Ana" userId="u1" nameStyle={{ colors: ['#ff0000'] }} style={base} />)
    expect(styleOf('Ana').color).toBe('#00ff00')
    await view.rerender(<StyledName name="Ana" userId="u1" nameStyle={null} style={base} />)
    expect(styleOf('Ana').color).toBe('#ffffff')
  })

  it('a cor do cargo aparece no nome sem cor própria', async () => {
    const view = await render(<StyledName name="Ana" roleColors={['#ff8800']} style={base} />)
    expect(styleOf('Ana').color).toBe('#ff8800')
    await view.rerender(<StyledName name="Ana" roleColors={[]} style={base} />)
    expect(styleOf('Ana').color).toBe('#ffffff')
  })

  it('cargo em degradê: da primeira à segunda cor, e o nome continua um texto só para o leitor de tela', async () => {
    await render(<StyledName name="Bia" roleColors={['#ff8800', '#3498db']} style={base} />)
    expect(screen.getByText('Bia')).toBeOnTheScreen()
    expect(styleOf('B').color).toBe('#ff8800')
    expect(styleOf('a').color).toBe('#3498db')
  })
})
