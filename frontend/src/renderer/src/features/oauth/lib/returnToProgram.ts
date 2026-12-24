import { programReturnUrl } from '../../../../../shared/programReturnUrl'

/**
 * Leva a pessoa de volta ao programa que pediu acesso. No navegador, a própria
 * aba; no aplicativo, o processo main abre fora dele. false = o endereço não
 * vale ou nada abriu.
 */
export async function returnToProgram(raw: string): Promise<boolean> {
  const url = programReturnUrl(raw)
  if (!url) return false
  const desktop = window.api?.authorizeLinks
  if (desktop) return desktop.returnToProgram(url)
  window.location.assign(url)
  return true
}
