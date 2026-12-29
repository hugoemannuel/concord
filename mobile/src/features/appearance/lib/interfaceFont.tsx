import * as ReactNative from 'react-native'
import { useContext, type ComponentType } from 'react'
import type { StyleProp, TextStyle } from 'react-native'

// O Android não tem "fonte padrão do app" em JS. Os componentes de texto saem do react-native por getters, lidos a
// cada desenho: trocá-los aqui, antes da primeira tela, põe a fonte no app inteiro sem mexer nas telas (ADR 0134).

interface TextLike {
  style?: StyleProp<TextStyle>
}

/** `Base` com a fonte por baixo do estilo: quem pede uma família própria (código, nomes) continua com a dela. */
export function withFont<P extends TextLike>(Base: ComponentType<P>, fontFamily: string): ComponentType<P> {
  function Themed(props: P) {
    // Dentro de outro texto a fonte já é herdada; repetir apagaria a família de quem está em volta.
    const nested = useContext(ReactNative.unstable_TextAncestorContext)
    return <Base {...props} style={nested ? props.style : [{ fontFamily }, props.style]} />
  }
  return Object.assign(Themed, Base)
}

type Exports = Record<'Text' | 'TextInput', ComponentType<TextLike>>

/** Troca Text e TextInput de `target` (o react-native) pelos com a fonte. */
export function installInterfaceFont(fontFamily: string, target: Exports = ReactNative as unknown as Exports): void {
  for (const name of ['Text', 'TextInput'] as const) {
    const themed = withFont(target[name], fontFamily)
    Object.defineProperty(target, name, { configurable: true, enumerable: true, get: () => themed })
  }
}
