import Button from '../../../shared/ui/Button'

interface AvisoCardProps {
  titleId?: string
  /** Selo discreto no topo (ex.: "Aviso da equipe" ou "Aviso para <Servidor>"). */
  badge?: string | null
  title: string
  text: string
  /** Endereço completo da imagem ("" = sem). */
  imageSrc: string
  /** Vazio = só o Entendi. */
  buttonLabel: string
  onClose(): void
  onAction(): void
}

/** O cartão do aviso (sem o Modal): o mesmo na tela de todo mundo e na prévia de quem escreve. */
function AvisoCard({
  titleId,
  badge,
  title,
  text,
  imageSrc,
  buttonLabel,
  onClose,
  onAction
}: AvisoCardProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      {imageSrc && <img src={imageSrc} alt="" className="max-h-72 w-full rounded-xl bg-primary object-contain" />}
      <div className="flex flex-col gap-1.5">
        {badge && (
          <span className="self-start rounded-full bg-brand/15 px-2.5 py-0.5 text-ds-xs font-semibold text-brand">
            {badge}
          </span>
        )}
        <h2 id={titleId} className="break-words text-ds-lg font-bold text-strong">
          {title}
        </h2>
        <p className="whitespace-pre-line break-words text-ds-sm text-secondary">{text}</p>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant={buttonLabel ? 'ghost' : 'primary'} className="w-full sm:w-auto" onClick={onClose}>
          Entendi
        </Button>
        {buttonLabel && (
          <Button type="button" className="w-full sm:w-auto" onClick={onAction}>
            {buttonLabel}
          </Button>
        )}
      </div>
    </div>
  )
}

export default AvisoCard
