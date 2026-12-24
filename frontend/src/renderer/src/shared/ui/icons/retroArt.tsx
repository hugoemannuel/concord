// Desenho da Retrospectiva (ADR 0125): a luminária da marca, pendurada. Não é
// ícone de UI: tem tamanho livre e pega a lâmpada da cor da luz da tela.

interface ArtProps {
  className?: string
  style?: React.CSSProperties
}

/** Luminária de teto: cúpula em `currentColor` e a lâmpada em `--luz`. */
export function PendantLampArt({ className, style }: ArtProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 200 118" aria-hidden="true" className={className} style={style}>
      <circle cx="100" cy="14" r="14" fill="currentColor" />
      <path d="M12 100A88 82 0 0 1 188 100Z" fill="currentColor" />
      <path
        d="M34 84A68 62 0 0 1 78 34"
        fill="none"
        stroke="#fff"
        strokeOpacity=".22"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <ellipse cx="100" cy="100" rx="82" ry="17" fill="var(--luz)" />
    </svg>
  )
}
