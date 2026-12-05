/**
 * Tratamento do microfone (WebRTC do aparelho): supressão de ruído, cancelamento de eco e ganho automático. Vai como
 * opção de captura ao LiveKit; no Android também liga ou desliga o efeito do próprio aparelho quando ele tem.
 */
export interface MicProcessing {
  noiseSuppression: boolean
  echoCancellation: boolean
  autoGainControl: boolean
}

/** O padrão do LiveKit e do Discord: tudo ligado. */
export const MIC_PROCESSING_DEFAULTS: MicProcessing = { noiseSuppression: true, echoCancellation: true, autoGainControl: true }
