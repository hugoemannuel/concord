import { callController } from '../lib/callRuntime'
import { LiveScreen } from '../lib/livekitScreen'
import { LiveMiniPlayer } from './LiveMiniPlayer'

/** A miniatura ligada à chamada de verdade (a parte com o SDK fica aqui, fora do LiveMiniPlayer que os testes usam). */
export function LiveMini() {
  return <LiveMiniPlayer onStop={(userId) => callController.stopWatching(userId)} renderScreen={(userId) => <LiveScreen userId={userId} />} />
}
