import Button from '../../../shared/ui/Button'
import BadgeIcon from '../../levels/components/BadgeIcon'
import { APOIO_TITLE_ID } from './ApoioAmountStep'

/** Último passo: o Pix caiu. */
function ApoioPaidStep({ position, onClose }: { position: number; onClose(): void }): React.JSX.Element {
  const text = position > 0 ? `Recebido, obrigado! Você está em ${position}º.` : 'Recebido, obrigado!'
  return (
    <div className="flex flex-col items-center gap-4 py-4 text-center">
      <BadgeIcon category="coracao" tier={1} size={96} rarity="mitico" hero />
      <h2 id={APOIO_TITLE_ID} aria-live="polite" className="text-ds-xl font-bold text-strong">
        {text}
      </h2>
      <Button size="lg" className="w-full" onClick={onClose}>
        Fechar
      </Button>
    </div>
  )
}

export default ApoioPaidStep
