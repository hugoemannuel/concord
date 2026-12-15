import { playClip } from '../../appsounds/lib/clipPlayer'
import { useAppSoundsStore } from '../../appsounds/store/appSoundsStore'
import { useCallStore } from '../../call/store/callStore'
import { natalSoundsOn } from './natalSoundsOn'

/** Só carrega quando o primeiro presente estoura (como os clipes do pacote Natal). */
const loadClip = (): Promise<string> =>
  import('../../../assets/natal/efeitos/estouro.mp3?inline').then((m) => m.default)

/**
 * O estouro do presente clicado (um estalo de fogos com sininho). Segue as
 * regras dos sons do tema: "Sons de Natal" ligado, no volume dos sons do app, e
 * calado para quem está ensurdecido.
 */
export function playGiftPop(): void {
  if (!natalSoundsOn() || useCallStore.getState().deafened) return
  const gain = useAppSoundsStore.getState().settings.volume / 100
  if (gain <= 0) return
  void playClip('natal-presente', 'natal:estouro', gain, loadClip)
}
