import { showToast } from '../../../shared/store/toastStore'
import { ScreenShareSetupError } from './displayMedia'

// O aviso de quando a escolha da tela não deu certo.

// Aviso com instruções de instalação (portal de tela no Linux): dá tempo de ler.
const SETUP_TOAST_MS = 20000

/** Fechou o seletor: foi escolha da pessoa, não falha. */
const gaveUp = (err: unknown): boolean => (err as DOMException)?.name === 'NotAllowedError'

/** `message`: o que dizer quando não foi a pessoa que desistiu. */
export function explainPickFailure(
  err: unknown,
  message = 'Não foi possível compartilhar a tela.'
): void {
  // Ex.: Linux sem o xdg-desktop-portal: diz o que instalar.
  if (err instanceof ScreenShareSetupError) showToast.error(err.message, SETUP_TOAST_MS)
  else if (!gaveUp(err)) showToast.error(message)
}
