import { useState } from 'react'
import { useCallStore } from '../../../call/store/callStore'
import { useVideoSettingsStore } from '../../../call/store/videoSettingsStore'
import { deviceOptions } from '../../../call/lib/audioDevices'
import { resolveBackgroundEffect } from '../../../call/lib/videoBackground'
import { useAudioDevices } from '../../../call/hooks/useAudioDevices'
import Switch from '../../../../shared/ui/Switch'
import BackgroundPicker from '../../../call/components/BackgroundPicker'
import CaptureBorderSetting from '../../../call/components/CaptureBorderSetting'
import VideoPreview from '../../../call/components/VideoPreview'
import { useBackgroundUpload } from '../../../call/hooks/useBackgroundUpload'
import { useVideoPreview } from '../../../call/hooks/useVideoPreview'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import Button from '../../../../shared/ui/Button'

/** Configurações → Vídeo: câmera, prévia ao vivo e fundo (como no Discord). */
export function VideoSection(): React.JSX.Element {
  const cameraId = useVideoSettingsStore((s) => s.cameraId)
  const background = useVideoSettingsStore((s) => s.background)
  const customs = useVideoSettingsStore((s) => s.customs)
  const alwaysPreview = useVideoSettingsStore((s) => s.alwaysPreview)
  const setAlwaysPreview = useVideoSettingsStore((s) => s.setAlwaysPreview)
  const setBackground = useVideoSettingsStore((s) => s.setBackground)
  const addCustom = useVideoSettingsStore((s) => s.addCustom)
  const addCustomGif = useVideoSettingsStore((s) => s.addCustomGif)
  const removeCustom = useVideoSettingsStore((s) => s.removeCustom)
  const setCameraDevice = useCallStore((s) => s.setCameraDevice)

  const [testing, setTesting] = useState(false)
  const effect = resolveBackgroundEffect(background, customs)
  const { stream, error, effectFailed } = useVideoPreview(testing, cameraId, effect)
  // Os nomes das câmeras só aparecem depois da permissão: relista quando a prévia abre.
  const devices = useAudioDevices({ probe: false, refreshKey: stream !== null })
  const cameras = deviceOptions(devices, 'videoinput')
  const checkedId = cameras.some((c) => c.id === cameraId) ? cameraId : ''
  const { upload, error: uploadError } = useBackgroundUpload(
    (dataUrl) => addCustom(dataUrl),
    (blob) => addCustomGif(blob)
  )

  return (
    <div className="space-y-4 rounded-xl border border-subtle bg-fg/5 p-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-ds-sm font-medium text-muted">Câmera</span>
        <select
          value={checkedId}
          onChange={(e) => void setCameraDevice(e.target.value)}
          className="glass-input !py-2 text-ds-sm"
        >
          {cameras.map((c) => (
            <option key={c.id} value={c.id} className="bg-floating">
              {c.label}
            </option>
          ))}
        </select>
      </label>

      <div className="space-y-2">
        <VideoPreview
          stream={stream}
          loading={testing && !error}
          error={error}
          idle="Clique em “Testar vídeo” para ver como você aparece."
        />
        {effectFailed && (
          <p className="text-ds-xs text-warning">
            Não foi possível aplicar o fundo neste computador. O vídeo segue normal.
          </p>
        )}
        <Button type="button" onClick={() => setTesting((v) => !v)}>
          {testing ? 'Parar teste' : 'Testar vídeo'}
        </Button>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-subtle pt-4">
        <div>
          <p className="text-ds-sm font-medium text-strong">Sempre ver prévia do vídeo</p>
          <p className="text-ds-xs text-muted">
            Mostra a prévia antes de ligar a câmera em uma chamada.
          </p>
        </div>
        <Switch
          checked={alwaysPreview}
          onChange={setAlwaysPreview}
          label="Sempre ver prévia do vídeo"
        />
      </div>

      <CaptureBorderSetting />

      <div className="space-y-2 border-t border-subtle pt-4">
        <SectionHeader as="p">
          Fundo do vídeo
        </SectionHeader>
        <BackgroundPicker
          value={background}
          customs={customs}
          error={uploadError}
          onChange={setBackground}
          onUpload={upload}
          onRemoveCustom={removeCustom}
        />
        <p className="text-ds-xs text-muted">
          A separação do fundo roda no seu computador: o vídeo original não sai dele.
        </p>
      </div>
    </div>
  )
}
