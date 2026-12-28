import { loadAsync } from 'expo-font'
import { useEffect, useState } from 'react'
import { themeExtras } from '../../../shared/theme/tokens'
import { installInterfaceFont } from '../lib/interfaceFont'
import { interfaceFont } from '../lib/themeFonts'

const font = interfaceFont(themeExtras?.shape.font)

/** Põe a fonte do tema no app antes da primeira tela; false enquanto o arquivo dela carrega. */
export function useInterfaceFont(): boolean {
  const [ready, setReady] = useState(!font)
  useEffect(() => {
    if (!font) return
    const { family, file } = font
    const loaded = file === null ? Promise.resolve() : loadAsync({ [family]: file })
    // Não carregou: o app abre com a letra do aparelho.
    loaded.then(() => installInterfaceFont(family)).catch(() => undefined).finally(() => setReady(true))
  }, [])
  return ready
}
