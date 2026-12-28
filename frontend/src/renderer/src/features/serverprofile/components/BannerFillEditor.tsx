import { ChipGroup } from '../../settings/components/profile/controls'
import type { ServerArt } from '../api/serverProfile'
import { fillMode, startGradient, startSolid } from '../lib/bannerFill'
import FillControls from './FillControls'

const MODE_CHIPS = [
  { id: 'solid', label: 'Cor única' },
  { id: 'gradient', label: 'Degradê' }
]

/** Cor própria do banner: uma cor só ou um degradê de 2 a 4 cores, no seletor completo. */
export default function BannerFillEditor({
  label,
  value,
  onChange
}: {
  label: string
  value: ServerArt
  onChange: (art: ServerArt) => void
}): React.JSX.Element {
  const mode = fillMode(value)
  return (
    <div className="flex flex-col gap-3">
      <ChipGroup
        label={`${label}: cor própria`}
        options={MODE_CHIPS}
        value={mode}
        onPick={(id) => onChange(id === 'solid' ? startSolid(value) : startGradient(value))}
        className="grid-cols-2 sm:max-w-xs"
      />
      {mode !== 'palette' && <FillControls label={label.toLowerCase()} value={value} onChange={onChange} />}
    </div>
  )
}
