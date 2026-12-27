import Button from '../../../../shared/ui/Button'
import { CopyIcon } from '../../../../shared/ui/icons'
import { useCopyProfileStore, type CopyProfileTarget } from '../../store/copyProfileStore'

/** "Copiar perfil" no cartão de outra pessoa: fecha o cartão e pede a confirmação. */
export default function CopyProfileButton({
  target,
  onOpen
}: {
  target: CopyProfileTarget
  onOpen: () => void
}): React.JSX.Element {
  const ask = (): void => {
    onOpen()
    useCopyProfileStore.getState().ask(target)
  }
  return (
    <div className="mt-2">
      <Button size="sm" variant="secondary" icon={CopyIcon} onClick={ask} className="w-full">
        Copiar perfil
      </Button>
    </div>
  )
}
