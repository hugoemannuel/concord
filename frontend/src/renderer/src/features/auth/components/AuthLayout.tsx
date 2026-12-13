import { LampArt, NoteArrowArt, RoomFrameArt, SalinhaLogoArt } from '../../../shared/ui/icons'

interface AuthLayoutProps {
  children: React.ReactNode
  /** Brilho da luminária, de 0 a 1 (lib/authScene: lampLevel). */
  light?: number
  /** Balança a luminária (erro ao enviar). */
  shake?: boolean
  /** Bilhete escrito à mão ao lado da luminária. */
  note?: string
}

// Estrelas fixas (posição em %, atraso da piscada): só enfeite.
const STARS: [number, number, number][] = [
  [6, 16, 0.2],
  [14, 44, 1.4],
  [9, 78, 0.8],
  [22, 26, 2.1],
  [19, 64, 0.5],
  [30, 88, 1.9],
  [40, 10, 1.1],
  [52, 6, 2.6],
  [66, 92, 0.3],
  [80, 62, 1.6],
  [88, 84, 0.9],
  [93, 40, 2.3],
  [74, 8, 1.2],
  [96, 12, 0.6]
]

/**
 * Moldura das telas de conta: o quarto da landing à noite. A luminária acende
 * conforme a pessoa preenche (light), balança no erro e o cartão fica dentro da
 * moldura torta do logo. No celular o cartão sobe como folha de baixo.
 * Cores e posições: assets/authNight.css.
 */
function AuthLayout({
  children,
  light = 0.6,
  shake = false,
  note
}: AuthLayoutProps): React.JSX.Element {
  return (
    <div className="auth-night">
      <div className="auth-pool" style={{ opacity: light }} aria-hidden="true" />
      <div aria-hidden="true">
        {STARS.map(([left, top, delay]) => (
          <i
            key={`${left}-${top}`}
            className="auth-star"
            style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s` }}
          />
        ))}
      </div>
      <div className="auth-brand">
        <SalinhaLogoArt className="size-8" />
        salinha
      </div>
      <div className="auth-stage">
        <div className="auth-wrap">
          <RoomFrameArt className="auth-frame" />
          <div className="auth-beam" style={{ opacity: light }} aria-hidden="true" />
          <LampArt className={`auth-lamp ${shake ? 'is-shaking' : ''}`} light={light} />
          {note && (
            <p className="auth-note" aria-hidden="true">
              <NoteArrowArt className="auth-note-arrow" />
              {note}
            </p>
          )}
          <main className="auth-card">{children}</main>
        </div>
      </div>
    </div>
  )
}

export default AuthLayout
