/** O que soltar o dedo faz, conforme onde ele está em relação a onde começou. */
export type VoiceDrop = 'send' | 'review' | 'cancel'

/** Quanto o dedo precisa sair do botão para mudar o que soltar faz. */
const DISTANCE = 80

/** Em cima do botão envia; para cima, ouve antes de enviar; para o lado (ou para baixo), cancela. */
export function voiceDropAt(dx: number, dy: number): VoiceDrop {
  if (Math.hypot(dx, dy) <= DISTANCE) return 'send'
  return -dy > Math.abs(dx) ? 'review' : 'cancel'
}
