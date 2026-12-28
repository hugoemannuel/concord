import { render, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native'
import { TypingIndicator } from './TypingIndicator'

describe('TypingIndicator', () => {
  afterEach(() => jest.restoreAllMocks())

  it('uma pessoa, duas e várias, com o texto do desktop', async () => {
    const view = await render(<TypingIndicator names={['Ana']} />)
    expect(screen.getByText('Ana está digitando…')).toBeOnTheScreen()
    await view.rerender(<TypingIndicator names={['Ana', 'Bia']} />)
    expect(screen.getByText('Ana e Bia estão digitando…')).toBeOnTheScreen()
    await view.rerender(<TypingIndicator names={['a', 'b', 'c', 'd']} />)
    expect(screen.getByText('Várias pessoas estão digitando…')).toBeOnTheScreen()
  })

  it('frase e desenho de quem personalizou, com o nome antes', async () => {
    await render(<TypingIndicator names={['Ana']} style={{ animation: 'foguete', phrase: 'já vai' }} />)
    expect(screen.getByText(/^Ana \u2068já vai…\u2069$/)).toBeOnTheScreen()
    expect(screen.getByTestId('digitando-foguete', { includeHiddenElements: true })).toBeOnTheScreen()
  })

  it('desenho que este app não conhece vira os pontinhos', async () => {
    await render(<TypingIndicator names={['Ana']} style={{ animation: 'do-futuro', phrase: '' }} />)
    expect(screen.getByText('Ana está digitando…')).toBeOnTheScreen()
    expect(screen.getByTestId('digitando-pontinhos', { includeHiddenElements: true })).toBeOnTheScreen()
  })

  it('"remover animações" do sistema deixa o desenho parado', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
    const loop = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() }
    jest.spyOn(Animated, 'loop').mockReturnValue(loop)
    await render(<TypingIndicator names={['Ana']} style={{ animation: 'onda', phrase: '' }} />)
    await waitFor(() => expect(loop.stop).toHaveBeenCalled())
    // Tudo que chegou a começar antes da resposta do sistema parou, e nada recomeçou.
    expect(loop.stop).toHaveBeenCalledTimes(loop.start.mock.calls.length)
  })

  // Regressão: a linha flutuava por cima do fim da lista e cobria a última mensagem.
  it('tem o lugar dela sempre reservado: não cobre a última mensagem nem empurra o chat ao aparecer', async () => {
    const view = await render(<TypingIndicator names={[]} />)
    const empty = StyleSheet.flatten(screen.getByTestId('digitando').props.style)
    await view.rerender(<TypingIndicator names={['Ana']} />)
    const typing = StyleSheet.flatten(screen.getByTestId('digitando').props.style)
    expect(typing).toEqual(empty)
    expect(typing.position).toBeUndefined()
    expect(typing.minHeight).toBeGreaterThan(0)
  })

  it('ninguém digitando: nada aparece', async () => {
    await render(<TypingIndicator names={[]} />)
    expect(screen.queryByText(/digitando/)).toBeNull()
  })
})
