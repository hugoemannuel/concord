import { PendantLampArt } from '../../../shared/ui/icons'

/** A luminária da marca pendurada no teto da tela (posição no CSS de cada tela). */
function Luminaria({ className = '' }: { className?: string }): React.JSX.Element {
  return (
    <div className={`rt-luminaria ${className}`} aria-hidden="true">
      <PendantLampArt className="rt-luminaria-cupula" />
    </div>
  )
}

export default Luminaria
