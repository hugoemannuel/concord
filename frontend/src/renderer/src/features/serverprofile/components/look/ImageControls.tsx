import { CrosshairIcon } from '../../../../shared/ui/icons'
import { IMAGE_POSITIONS } from '../../../appearance/lib/imagePosition'
import { MIN_IMAGE_DIM } from '../../../appearance/lib/paletteSurfaces'
import { IMAGE_BLUR_MAX } from '../../../appearance/lib/themeInput'
import { ChipGroup, RangeField, SubLabel } from '../../../settings/components/profile/controls'
import { gradientArrow } from '../../../settings/components/profile/theme/effectIcons'
import type { ServerTheme } from '../../api/serverProfile'
import { withCustom } from '../../lib/themeCustom'

/** A opacidade é o escurecimento ao contrário; o app sempre escurece um mínimo, para o texto se ler. */
const MAX_OPACITY = 100 - MIN_IMAGE_DIM

const POSITION_CHIPS = IMAGE_POSITIONS.map(({ id, label, arrow }) => ({
  id,
  label,
  icon: arrow === undefined ? CrosshairIcon : gradientArrow(arrow),
  iconOnly: true
}))

/** Opacidade, desfoque e posição da imagem enviada. */
export default function ImageControls({
  theme,
  onChange
}: {
  theme: ServerTheme
  onChange: (next: ServerTheme) => void
}): React.JSX.Element {
  const { blur = 0, position = '' } = theme.custom ?? {}
  const opacity = Math.min(MAX_OPACITY, 100 - theme.dim)
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3">
        <RangeField
          label="Opacidade"
          value={opacity}
          min={0}
          max={MAX_OPACITY}
          display={`${opacity}%`}
          onChange={(next) => onChange({ ...theme, dim: 100 - next })}
        />
        <p className="-mt-2 text-ds-xs text-muted">Vai até {MAX_OPACITY}% para o texto continuar fácil de ler.</p>
        <RangeField
          label="Desfoque"
          value={blur}
          min={0}
          max={IMAGE_BLUR_MAX}
          display={blur === 0 ? 'Desligado' : `${blur} px`}
          onChange={(next) => onChange(withCustom(theme, { blur: next }))}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <SubLabel>Posição</SubLabel>
        <ChipGroup
          label="Posição da imagem"
          options={POSITION_CHIPS}
          value={position}
          onPick={(id) => onChange(withCustom(theme, { position: id }))}
          className="max-w-48 grid-cols-3"
        />
        <p className="text-ds-xs text-muted">A parte da imagem que continua à vista quando ela não cabe inteira.</p>
      </div>
    </div>
  )
}
