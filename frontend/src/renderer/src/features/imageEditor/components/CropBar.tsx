import Button from '../../../shared/ui/Button'
import { MirrorIcon, RotateRightIcon } from '../../../shared/ui/icons'
import type { EditHistory } from '../hooks/useEditHistory'
import type { Size } from '../lib/cropBox'
import { mirror, nextRatio, ratioOptions, rotateRight, withRatio } from '../lib/editState'
import Choice from './Choice'

/** Girar, espelhar e a proporção do recorte. */
function CropBar({ history: { now, apply }, natural }: { history: EditHistory; natural: Size }): React.JSX.Element {
  return (
    <>
      <Button type="button" size="md" variant="secondary" icon={RotateRightIcon} onClick={() => apply(rotateRight(now))}>
        Girar
      </Button>
      <Button type="button" size="md" variant="secondary" icon={MirrorIcon} onClick={() => apply(mirror(now))}>
        Espelhar
      </Button>
      <div role="group" aria-label="Proporção do recorte" className="flex shrink-0 gap-1">
        <Choice label="Livre" selected={now.ratio === null} onSelect={() => apply(withRatio(now, null, natural))}>
          Livre
        </Choice>
        {ratioOptions(now.ratio).map((option) => (
          <Choice
            key={option.label}
            label={option.label}
            selected={option.selected}
            onSelect={() => apply(withRatio(now, nextRatio(option), natural))}
          >
            {option.label}
          </Choice>
        ))}
      </div>
    </>
  )
}

export default CropBar
