import { useEffect, useRef } from 'react'
import Button from '../../../shared/ui/Button'
import { AlertCircleIcon } from '../../../shared/ui/icons'
import LinkField from '../../invitelinks/components/LinkField'

/** O token recém-criado, mostrado uma vez só. */
export default function NewToken({
  token,
  onDone
}: {
  token: string
  onDone: () => void
}): React.JSX.Element {
  // O botão que tinha o foco sumiu com o formulário: a leitura segue daqui.
  const intro = useRef<HTMLParagraphElement>(null)
  useEffect(() => intro.current?.focus(), [])
  return (
    <div className="flex flex-col gap-4">
      <p
        ref={intro}
        tabIndex={-1}
        className="focus-ring rounded text-ds-sm leading-relaxed text-normal"
      >
        Copie agora e guarde num lugar seguro. Ele não aparece de novo.
      </p>
      <LinkField label="Token" link={token} />
      <p className="flex gap-2 rounded-lg bg-warning/10 px-3 py-2.5 text-ds-sm leading-relaxed text-normal">
        <AlertCircleIcon size={20} className="mt-0.5 shrink-0 text-warning" />
        <span className="min-w-0">
          Quem tiver este token age pela sua conta, com as permissões que você marcou. Não mande
          para ninguém nem cole em conversa. Se vazar, apague.
        </span>
      </p>
      <Button className="sm:self-end" onClick={onDone}>
        Já guardei
      </Button>
    </div>
  )
}
