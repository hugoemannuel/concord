// Desenhos de marca das telas de conta (a "porta da Salinha"), com as cores da
// landing. Não são ícones de UI: têm cor própria e tamanho livre. Sempre
// decorativos (aria-hidden); o texto da tela diz o que importa.
import { useId } from 'react'

interface ArtProps {
  className?: string
  style?: React.CSSProperties
}

/** Logo da Salinha em cores (sala, luminária e monitor). */
export function SalinhaLogoArt({ className, style }: ArtProps): React.JSX.Element {
  const id = useId()
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={className} style={style}>
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4b22c9" />
          <stop offset="1" stopColor="#2a0e85" />
        </linearGradient>
        <linearGradient id={`${id}beam`} x1=".85" y1="0" x2=".3" y2="1">
          <stop offset="0" stopColor="#c9b2ff" stopOpacity=".95" />
          <stop offset="1" stopColor="#9a6bff" stopOpacity=".35" />
        </linearGradient>
        <linearGradient id={`${id}scr`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b996ff" />
          <stop offset="1" stopColor="#9563fb" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill={`url(#${id}bg)`} />
      <path
        d="M112 166 L360 112 Q404 103 408 148 L420 368 Q422 402 388 402 L124 402 Q96 402 96 374 L96 192 Q96 170 112 166 Z"
        fill="none"
        stroke="#9b6aff"
        strokeWidth="24"
        strokeLinejoin="round"
      />
      <path d="M318 112 L386 178 L346 252 L166 252 Z" fill={`url(#${id}beam)`} />
      <path
        d="M388 98 C394 60 448 60 438 104 Q432 128 410 140"
        fill="none"
        stroke="#1d0a57"
        strokeWidth="15"
        strokeLinecap="round"
      />
      <g transform="translate(352 145) rotate(45)">
        <path d="M-50 0 A50 50 0 0 1 50 0 Z" fill="#1d0a57" />
        <ellipse rx="46" ry="13" fill="#e6dbff" />
        <circle cy="-58" r="12" fill="#1d0a57" />
      </g>
      <rect x="148" y="236" width="216" height="154" rx="20" fill="#1d0a57" />
      <rect x="166" y="254" width="180" height="118" rx="9" fill={`url(#${id}scr)`} />
      <rect x="234" y="388" width="44" height="28" fill="#1d0a57" />
      <rect x="182" y="410" width="148" height="24" rx="12" fill="#1d0a57" />
    </svg>
  )
}

/** Luminária pendurada; `light` (0 a 1) é o brilho da lâmpada. */
export function LampArt({
  className,
  style,
  light
}: ArtProps & { light: number }): React.JSX.Element {
  const arc = 'M58 30 C62 4 118 2 112 44 Q108 66 84 78'
  return (
    <svg viewBox="0 0 140 140" aria-hidden="true" className={className} style={style}>
      <path d={arc} fill="none" stroke="#1d0a57" strokeWidth="10" strokeLinecap="round" />
      <path d={arc} fill="none" stroke="#3a1c9a" strokeWidth="3" strokeLinecap="round" />
      <g transform="translate(62 92) rotate(45)">
        <path d="M-36 0 A36 36 0 0 1 36 0 Z" fill="#1d0a57" />
        <path
          d="M-30 -6 A30 30 0 0 1 -6 -30"
          stroke="#4b22c9"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
        <ellipse rx="33" ry="9" fill="#4a3a86" />
        <ellipse rx="33" ry="9" fill="#e6dbff" className="auth-bulb" style={{ opacity: light }} />
        <circle cy="-42" r="9" fill="#1d0a57" />
      </g>
    </svg>
  )
}

/** A moldura torta do logo: o "quarto" atrás do cartão. */
export function RoomFrameArt({ className, style }: ArtProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={className}
      style={style}
    >
      <path
        d="M4 13 L88 2 Q97 1 97.6 9 L100 95 Q100 100 95.5 100 L4.5 100 Q0 100 0 95.5 L0 18 Q0 14 4 13 Z"
        fill="rgba(42,14,133,.38)"
        stroke="#9b6aff"
        strokeWidth="4"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Seta desenhada à mão do bilhete, apontando para a luminária. */
export function NoteArrowArt({ className }: ArtProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 46 34" aria-hidden="true" className={className}>
      <path
        d="M40 30 C26 30 12 22 8 6 M8 6 L4 15 M8 6 L16 11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Envelope com a carta saindo; `checked` põe o selo verde de confirmado. */
export function EnvelopeArt({
  className,
  checked
}: ArtProps & { checked?: boolean }): React.JSX.Element {
  return (
    <svg viewBox="0 0 120 92" aria-hidden="true" className={className}>
      <rect x="24" y="10" width="64" height="52" rx="6" fill="#e6dbff" />
      <path d="M35 24h42M35 34h28" stroke="#9b6aff" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M8 38 L56 66 L104 38 V83 Q104 88 99 88 H13 Q8 88 8 83 Z"
        fill="#1d0a57"
        stroke="#07021a"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M10 84 L44 61 M102 84 L68 61"
        stroke="#4b22c9"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {checked && (
        <>
          <circle cx="98" cy="20" r="17" fill="#45a366" stroke="#07021a" strokeWidth="3" />
          <path
            d="M90 20.5l5.5 5.5L106 15"
            fill="none"
            stroke="#fff"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  )
}
