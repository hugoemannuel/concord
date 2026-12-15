import { useState } from 'react'
import { eyeDropperSupported, pickScreenColor } from '../../lib/eyeDropper'
import { hexToHsv, hsvToHex, parseHexInput, type Hsv } from '../../lib/hsv'
import IconButton from '../IconButton'
import { EyedropperIcon } from '../icons'
import ColorArea from './ColorArea'
import HexField from './HexField'
import HueSlider from './HueSlider'

/**
 * Seletor de cor completo: área de saturação e brilho, barra de matiz, campo HEX
 * e conta-gotas (só onde o navegador tem a API EyeDropper). Funciona com
 * teclado, mouse e toque; `value` e `onChange` em `#rrggbb`.
 */
export default function ColorPicker({
  value,
  label,
  onChange
}: {
  value: string
  /** O que está sendo escolhido ("Cor do banner"): prefixo dos nomes acessíveis. */
  label: string
  onChange: (hex: string) => void
}): React.JSX.Element {
  const hex = parseHexInput(value) ?? '#000000'
  // O HSV fica guardado: no cinza e no preto o matiz não sai do hex, e a barra não pode pular.
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(hex))
  const [shown, setShown] = useState(hex)
  const [canPick] = useState(eyeDropperSupported)
  if (hex !== shown) {
    setShown(hex)
    if (hsvToHex(hsv) !== hex) setHsv(hexToHsv(hex))
  }
  const changeHsv = (next: Hsv): void => {
    const nextHex = hsvToHex(next)
    setHsv(next)
    setShown(nextHex)
    if (nextHex !== hex) onChange(nextHex)
  }
  const pick = async (): Promise<void> => {
    const picked = await pickScreenColor()
    if (picked) onChange(picked)
  }
  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <ColorArea hsv={hsv} label={label} onChange={changeHsv} />
      <HueSlider hue={hsv.h} label={label} onChange={(h) => changeHsv({ ...hsv, h })} />
      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden="true" className="size-10 shrink-0 rounded-md border border-subtle" style={{ background: hex }} />
        <HexField value={hex} label={label} onChange={onChange} />
        {canPick && (
          <IconButton icon={EyedropperIcon} label="Pegar uma cor da tela" variant="filled" onClick={() => void pick()} />
        )}
      </div>
    </div>
  )
}
