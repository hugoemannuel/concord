import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { RoleName } from './RoleName'

const colorOf = (text: string): unknown => StyleSheet.flatten(screen.getByText(text).props.style).color

describe('RoleName', () => {
  it('cor lisa: o nome é um texto só', async () => {
    await render(<RoleName name="Bia" role={{ color: 0xff8800 }} style={{ color: 'white' }} />)
    expect(colorOf('Bia')).toBe('#ff8800')
  })

  it('sem cargo com cor, vale a cor de quem está em volta', async () => {
    await render(<RoleName name="Bia" role={undefined} style={{ color: 'white' }} />)
    expect(colorOf('Bia')).toBe('white')
  })

  it('degradê: da primeira à segunda cor, e o nome inteiro continua legível para o leitor de tela', async () => {
    await render(<RoleName name="Bia" role={{ color: 0xff8800, color_style: 'gradient', color_secondary: 0x3498db }} />)
    expect(screen.getByText('Bia')).toBeOnTheScreen()
    expect(colorOf('B')).toBe('#ff8800')
    expect(colorOf('a')).toBe('#3498db')
  })
})
