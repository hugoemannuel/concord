import { playClip } from '../../appsounds/lib/clipPlayer'
import { useAppSoundsStore } from '../../appsounds/store/appSoundsStore'
import { useCallStore } from '../../call/store/callStore'
import type { GiftKind } from '../lib/giftDrop'
import { natalSoundsOn } from './natalSoundsOn'

/** Só carrega quando o primeiro presente estoura (como os clipes do pacote Natal). */
const loadClip = (): Promise<string> =>
  import('../../../assets/natal/efeitos/estouro.mp3?inline').then((m) => m.default)

/** Quantos estalos em sequência: quanto mais raro o presente, mais fogos. */
const POPS: Record<GiftKind, number> = { comum: 1, raro: 2, dourado: 3 }
const POP_GAP_MS = 230

/**
 * O estouro do presente clicado (um estalo de fogos com sininho; o raro dá
 * dois e o dourado, três). Segue as regras dos sons do tema: "Sons de Natal"
 * ligado, no volume dos sons do app, e calado para quem está ensurdecido.
 */
export function playGiftPop(kind: GiftKind = 'comum'): void {
  if (!natalSoundsOn() || useCallStore.getState().deafened) return
  const gain = useAppSoundsStore.getState().settings.volume / 100
  if (gain <= 0) return
  // Cada raridade tem a sua chave: os estalos seguintes não cortam o primeiro.
  for (let i = 0; i < POPS[kind]; i++) {
    setTimeout(() => void playClip(`natal-presente-${i}`, 'natal:estouro', gain, loadClip), i * POP_GAP_MS)
  }
}
