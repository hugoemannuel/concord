import type { EditHistory } from '../hooks/useEditHistory'
import type { Size } from '../lib/cropBox'
import { mirror, nextRatio, ratioOptions, rotateRight, withRatio } from '../lib/editState'
import { Choice, ChoiceRow } from './Choice'

/** Girar, espelhar e a proporção do recorte. */
export function CropBar({ history: { now, apply }, natural }: { history: EditHistory; natural: Size }) {
  return (
    <>
      <ChoiceRow>
        <Choice label="Girar" onSelect={() => apply(rotateRight(now))} />
        <Choice label="Espelhar" onSelect={() => apply(mirror(now))} />
      </ChoiceRow>
      <ChoiceRow>
        <Choice label="Livre" selected={now.ratio === null} onSelect={() => apply(withRatio(now, null, natural))} />
        {ratioOptions(now.ratio).map((option) => (
          <Choice key={option.label} label={option.label} selected={option.selected} onSelect={() => apply(withRatio(now, nextRatio(option), natural))} />
        ))}
      </ChoiceRow>
    </>
  )
}
