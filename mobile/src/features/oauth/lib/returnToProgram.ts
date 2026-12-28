import { Linking } from 'react-native'
import { programReturnUrl } from './programReturnUrl'

/**
 * Leva a pessoa de volta ao programa que pediu acesso (o navegador ou o app dele).
 * false = o endereço não vale ou nada abriu.
 */
export async function returnToProgram(raw: string): Promise<boolean> {
  const url = programReturnUrl(raw)
  if (!url) return false
  return Linking.openURL(url).then(
    () => true,
    () => false
  )
}
