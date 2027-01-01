import IconButton from '../../../shared/ui/IconButton'
import { PencilIcon } from '../../../shared/ui/icons'
import type { DraftAttachment, ReplaceDraft } from '../../chat/lib/attachments'
import { useStillImage } from '../hooks/useStillImage'
import { ORIGINAL } from '../lib/editState'
import { useImageEditorStore } from '../store/imageEditorStore'

/** "Editar foto" na miniatura do anexo. GIF e imagem animada não têm o botão. */
function EditImageButton({ draft, onReplace }: { draft: DraftAttachment; onReplace: ReplaceDraft }): React.JSX.Element | null {
  const request = draft.edit ?? { original: draft.file, state: ORIGINAL }
  const still = useStillImage(request.original)
  if (!still) return null
  const edit = async (): Promise<void> => {
    const result = await useImageEditorStore.getState().open(request)
    if (result) onReplace(draft.localId, result)
  }
  return (
    <IconButton
      icon={PencilIcon}
      label="Editar foto"
      variant="media"
      className="absolute bottom-1 right-1 hover:bg-black/90!"
      onClick={() => void edit()}
    />
  )
}

export default EditImageButton
