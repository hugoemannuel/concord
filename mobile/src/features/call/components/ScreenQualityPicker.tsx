import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { SCREEN_FRAME_RATES, SCREEN_RESOLUTIONS } from '../lib/screenQuality'
import { usePublishStore } from '../store/publishStore'
import { useScreenQualityStore } from '../store/screenQualityStore'
import { ChoicePills } from './ChoicePills'

const RESOLUTIONS = SCREEN_RESOLUTIONS.map((value) => ({ value, label: value === 'source' ? 'Fonte' : value }))
const FRAME_RATES = SCREEN_FRAME_RATES.map((value) => ({ value, label: `${value} FPS` }))

/** "Qualidade da transmissão": vale na próxima vez que eu transmitir e, com uma no ar, na hora. */
export function ScreenQualityPicker() {
  const allowed = usePublishStore((s) => s.canStream)
  const quality = useScreenQualityStore((s) => s.quality)
  const choose = useScreenQualityStore((s) => s.choose)
  if (!allowed) return null
  return (
    <SettingsBlock title="Qualidade da transmissão" hint="Fonte mantém o tamanho da sua tela. Escolha menos para gastar menos internet e bateria.">
      <ChoicePills title="Resolução" options={RESOLUTIONS} value={quality.resolution} onChange={(resolution) => choose({ resolution })} />
      <ChoicePills title="Taxa de quadros" options={FRAME_RATES} value={quality.frameRate} onChange={(frameRate) => choose({ frameRate })} />
    </SettingsBlock>
  )
}
