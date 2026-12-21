// Desenhos do "digitando" personalizado (features/typingStyle). As partes com
// a classe typing-anim se mexem por assets/typingStyle.css; --i é a vez de cada uma.
import type { CSSProperties } from 'react'
import { Icon } from './Icon'

/** A vez da parte na animação (atraso em assets/typingStyle.css). */
export const animTurn = (i: number): CSSProperties => ({ '--i': i }) as CSSProperties

export function TypingKeyboardArt(): React.JSX.Element {
  return (
    <Icon size={20}>
      <path
        fillRule="evenodd"
        d="M4 5h16a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zm0 2a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1z"
      />
      {[5, 10.5, 16].map((x, i) => (
        <rect key={x} x={x} y="8.5" width="3" height="3" rx="0.7" className="typing-anim" style={animTurn(i)} />
      ))}
      <rect x="6.5" y="13" width="11" height="2.5" rx="0.8" className="typing-anim" style={animTurn(3)} />
    </Icon>
  )
}

export function TypingRocketArt(): React.JSX.Element {
  return (
    <Icon size={16}>
      <g className="typing-anim">
        <path
          fillRule="evenodd"
          d="M21.7 2.3C15.5 1.8 11 4.3 8 9l-4 .8a1 1 0 0 0-.5 1.7l9 9a1 1 0 0 0 1.7-.5l.8-4c4.7-3 7.2-7.5 6.7-13.7zM15.5 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"
        />
      </g>
      <path d="M6.2 15.3c-2.4.6-3.7 2.9-4 6.5 3.6-.3 5.9-1.6 6.5-4z" className="typing-anim typing-flame" />
    </Icon>
  )
}

export function TypingCoffeeArt(): React.JSX.Element {
  return (
    <Icon size={16}>
      <path
        fillRule="evenodd"
        d="M3 9h14v1.5h1.5a3.75 3.75 0 0 1 0 7.5h-2A5 5 0 0 1 12 21H8a5 5 0 0 1-5-5zm14 3.5V16h1.5a1.75 1.75 0 0 0 0-3.5z"
      />
      {[6, 9.5, 13].map((x, i) => (
        <rect key={x} x={x} y="2" width="1.8" height="5" rx="0.9" className="typing-anim" style={animTurn(i)} />
      ))}
    </Icon>
  )
}

export function TypingStarsArt(): React.JSX.Element {
  return (
    <Icon size={16}>
      <path d="M9 6q.9 6 7 7-6.1 1-7 7-.9-6-7-7 6.1-1 7-7z" className="typing-anim" style={animTurn(0)} />
      <path d="M18 2q.5 3.5 4 4-3.5.5-4 4-.5-3.5-4-4 3.5-.5 4-4z" className="typing-anim" style={animTurn(1)} />
      <path d="M19 15q.4 2.6 3 3-2.6.4-3 3-.4-2.6-3-3 2.6-.4 3-3z" className="typing-anim" style={animTurn(2)} />
    </Icon>
  )
}
