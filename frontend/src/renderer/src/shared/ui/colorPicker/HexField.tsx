import { useState } from 'react'
import { parseHexInput } from '../../lib/hsv'

/**
 * Campo HEX: aceita digitar e colar (`abc`, `#AABBCC`); a cor muda assim que o
 * texto vira uma cor válida e, ao sair do campo, o texto volta à cor em uso.
 */
export default function HexField({
  value,
  label,
  onChange
}: {
  value: string
  label: string
  onChange: (hex: string) => void
}): React.JSX.Element {
  const [text, setText] = useState(value)
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    setText(value)
  }
  const valid = parseHexInput(text) !== null
  return (
    <input
      type="text"
      aria-label={`${label}: código HEX`}
      aria-invalid={!valid}
      value={text}
      maxLength={16}
      spellCheck={false}
      autoComplete="off"
      autoCapitalize="off"
      onChange={(e) => {
        setText(e.target.value)
        const hex = parseHexInput(e.target.value)
        if (hex && hex !== value) {
          setShown(hex)
          onChange(hex)
        }
      }}
      onBlur={() => setText(value)}
      className={`glass-input min-h-10 min-w-0 flex-1 font-mono uppercase ${valid ? '' : 'border-danger'}`}
    />
  )
}
