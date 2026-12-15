import { useRef } from 'react'
import Button from '../../../shared/ui/Button'
import CloseButton from '../../../shared/ui/CloseButton'
import { ImageAddIcon } from '../../../shared/ui/icons'
import { useObjectUrl } from '../../../shared/hooks/useObjectUrl'
import { MAX_PROOFS, PROOF_ACCEPT, addProofs } from '../lib/conductForm'

function LocalProof({ file, index, onRemove }: { file: File; index: number; onRemove: () => void }): React.JSX.Element {
  const url = useObjectUrl(file)
  return (
    <li className="relative size-16 shrink-0 overflow-hidden rounded-md bg-fg/5 sm:size-20">
      {url && <img src={url} alt={`Prova ${index + 1}`} className="size-full object-cover" />}
      <CloseButton
        size="xs"
        variant="filled"
        label={`Remover prova ${index + 1}`}
        onClick={onRemove}
        className="absolute right-0.5 top-0.5"
      />
    </li>
  )
}

/** Escolhe de 1 a 4 imagens de prova, com a prévia e o botão de remover de cada uma. */
function ProofPicker({
  proofs,
  onChange,
  onError,
  disabled
}: {
  proofs: File[]
  onChange: (proofs: File[]) => void
  onError: (message: string | null) => void
  disabled?: boolean
}): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null)

  const pick = (picked: FileList | null): void => {
    const result = addProofs(proofs, Array.from(picked ?? []))
    onChange(result.proofs)
    onError(result.error ?? null)
  }

  return (
    <div className="flex flex-col gap-2">
      {proofs.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Provas escolhidas">
          {proofs.map((file, i) => (
            <LocalProof
              key={`${file.name}-${file.size}-${file.lastModified}-${i}`}
              file={file}
              index={i}
              onRemove={() => {
                onChange(proofs.filter((_, j) => j !== i))
                onError(null)
              }}
            />
          ))}
        </ul>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={PROOF_ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="Imagens de prova"
        onChange={(e) => {
          pick(e.target.files)
          e.target.value = ''
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          icon={ImageAddIcon}
          disabled={disabled || proofs.length >= MAX_PROOFS}
          onClick={() => inputRef.current?.click()}
        >
          Adicionar prova
        </Button>
        <span className="text-ds-xs text-muted">
          {proofs.length}/{MAX_PROOFS} imagens · até 5 MB cada
        </span>
      </div>
    </div>
  )
}

export default ProofPicker
