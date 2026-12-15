import estouroClip from '../../../assets/natal/efeitos/estouro.mp3?inline'
import { playClip } from '../../appsounds/lib/clipPlayer'
import { useAppSoundsStore } from '../../appsounds/store/appSoundsStore'
import { useCallStore } from '../../call/store/callStore'
import { natalSoundsOn } from './natalSoundsOn'

const loadClip = (): Promise<string> => Promise.resolve(estouroClip)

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
