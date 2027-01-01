import { Vibration } from 'react-native'

const TICK_MS = 12

/** O toque curto que avisa, no meio de um gesto: soltar agora vale. */
export const tick = (): void => Vibration.vibrate(TICK_MS)
