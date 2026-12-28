import { ChipGroup, RangeField, SubLabel, type ChipOption } from '../../../settings/components/profile/controls'
import { FONT_OPTIONS } from '../../lib/themeFonts'
import { RADIUS_MAX, type Density, type FontId } from '../../lib/themeInput'
import { EditorGroup, type GroupProps } from './EditorGroup'

const DENSITIES: { id: Density; label: string }[] = [
  { id: 'compact', label: 'Compacta' },
  { id: 'normal', label: 'Normal' },
  { id: 'comfortable', label: 'Confortável' }
]

/** Cada opção escrita na própria fonte. */
const FONTS: ChipOption[] = FONT_OPTIONS.map(({ id, label, bundled, system }) => ({ id, label, fontFamily: system, nameStyle: bundled ? { font: bundled } : undefined }))

function radiusLabel(radius: number): string {
  if (radius === 0) return 'Retos'
  return radius === 100 ? 'Padrão' : `${radius}%`
}

/** Cantos, densidade e fonte da interface. */
export function ShapeGroup({ draft, update }: GroupProps) {
  return (
    <EditorGroup title="Forma e fonte">
      <RangeField label="Cantos" value={draft.radius} min={0} max={RADIUS_MAX} step={10} display={radiusLabel(draft.radius)} onChange={(radius) => update({ radius }, 'radius')} />
      <SubLabel>Densidade</SubLabel>
      <ChipGroup label="Densidade" options={DENSITIES} value={draft.density} onPick={(density) => update({ density: density as Density }, 'density')} />
      <SubLabel>Fonte</SubLabel>
      <ChipGroup label="Fonte da interface" options={FONTS} value={draft.font} onPick={(font) => update({ font: font as FontId }, 'font')} />
    </EditorGroup>
  )
}
