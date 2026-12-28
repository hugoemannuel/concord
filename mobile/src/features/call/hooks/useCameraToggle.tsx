import { useState, type ReactNode } from 'react'
import { CameraPreviewSheet } from '../components/CameraPreviewSheet'
import { useCameraPrefsStore } from '../store/cameraPrefsStore'
import { useCameraStore } from '../store/cameraStore'
import { usePublishStore } from '../store/publishStore'

/** O botão da câmera: com "Sempre ver prévia do vídeo", mostra a prévia antes de ligar. */
export function useCameraToggle(toggle?: () => void): { toggle?: () => void; sheet: ReactNode } {
  const [previewing, setPreviewing] = useState(false)
  const on = useCameraStore((s) => s.on)
  const canStream = usePublishStore((s) => s.canStream)
  const alwaysPreview = useCameraPrefsStore((s) => s.alwaysPreview)
  if (!toggle) return { sheet: null }
  return {
    // Sem permissão no canal, o toque diz o motivo em vez de abrir a câmera à toa.
    toggle: alwaysPreview && !on && canStream ? () => setPreviewing(true) : toggle,
    sheet: previewing ? <CameraPreviewSheet onConfirm={toggle} onClose={() => setPreviewing(false)} /> : null
  }
}
