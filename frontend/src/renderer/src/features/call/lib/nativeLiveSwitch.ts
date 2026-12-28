import { finish, liveOnAir, profileHere, renewLive, type OnAir } from './nativeLiveShare'
import { loadScreenQuality } from './screenShareQuality'

// Trocar a tela ou janela da live nativa sem encerrá-la (docs/adr/0150). No Windows o
// seletor é o do app e abre com a live no ar: ela só para depois da escolha, quando o
// main troca um helper pelo outro. No Linux quem abre o seletor do sistema é o próprio
// helper, um por vez: a live anterior acaba antes, e fechar o seletor encerra a live.

/** true = a live segue com a fonte nova; rejeita se o seletor falhou (ela segue com a antiga). */
export async function switchNativeSource(): Promise<boolean> {
  const onAir = liveOnAir()
  if (!onAir) return false
  if (onAir.kind && !(await chooseSource(onAir))) return false
  const result = await renewLive(onAir, false)
  if (result === 'cancelled' && !onAir.kind) finish(onAir, { next: 'nothing' })
  return result !== 'cancelled'
}

/** A escolha fica guardada no main; false = desistiu, ou a live acabou com o seletor aberto. */
async function chooseSource(onAir: OnAir): Promise<boolean> {
  const pick = await onAir.bridge.pick()
  if (pick.status === 'missing') throw new Error('fonte não encontrada')
  if (pick.status === 'cancelled' || liveOnAir() !== onAir) return false
  onAir.kind = pick.kind
  onAir.quality = loadScreenQuality(profileHere())
  return true
}
