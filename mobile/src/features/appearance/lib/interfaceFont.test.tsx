import { render, screen } from '@testing-library/react-native'
import { StyleSheet, Text, TextInput, unstable_TextAncestorContext as InsideText } from 'react-native'
import { installInterfaceFont } from './interfaceFont'
import { FONT_OPTIONS, interfaceFont } from './themeFonts'
import { FONTS } from './themeInput'

const familyOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style)?.fontFamily

describe('fonte da interface', () => {
  it('todas as fontes do tema têm nome; a padrão é a do aparelho', () => {
    expect(FONT_OPTIONS.map((f) => f.id).sort()).toEqual([...FONTS].sort())
    expect(interfaceFont('outfit')).toBeNull()
    expect(interfaceFont('nova-demais')).toBeNull()
    expect(interfaceFont('serif')).toEqual({ family: 'serif', file: null })
    expect(interfaceFont('fredoka')?.family).toBe('nome-rounded')
  })

  it('vale em todo texto, mas não por cima de quem pede a própria família nem dentro de outro texto', async () => {
    const target = { Text, TextInput } as never as { Text: typeof Text; TextInput: typeof TextInput }
    installInterfaceFont('nome-rounded', target as never)
    const Themed = target.Text
    await render(
      <>
        <Themed>comum</Themed>
        <Themed style={{ fontFamily: 'monospace' }}>
          código
        </Themed>
        {/* O Text de verdade avisa os de dentro por este contexto; o do Jest, não. */}
        <InsideText.Provider value>
          <Themed>dentro</Themed>
        </InsideText.Provider>
        <target.TextInput accessibilityLabel="campo" />
      </>
    )
    expect(familyOf('comum')).toBe('nome-rounded')
    expect(familyOf('código')).toBe('monospace')
    expect(familyOf('dentro')).toBeUndefined()
    expect(StyleSheet.flatten(screen.getByLabelText('campo').props.style).fontFamily).toBe('nome-rounded')
  })
})
