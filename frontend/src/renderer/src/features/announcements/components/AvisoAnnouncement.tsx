import { useId } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import Modal from '../../../shared/ui/Modal'
import { imageOrigin } from '../../appearance/lib/themeImage'
import { appPathFromUrl } from '../../links/lib/appRouteLink'
import { serverOrigins } from '../../servers/lib/appInviteLink'
import { useApoioStore } from '../../apoio/store/apoioStore'
import type { Aviso } from '../api/avisos'
import { resolveTarget, type AvisoAction } from '../lib/avisos'
import type { AnnouncementContentProps } from '../lib/types'
import AvisoCard from './AvisoCard'

const ORIGIN = imageOrigin(API_BASE_URL)

export const avisoImageSrc = (a: Pick<Aviso, 'image_url'>): string => (a.image_url ? `${ORIGIN}${a.image_url}` : '')

/** A tela do app a que o botão leva; null quando ele leva a outro lugar. */
const screenOf = (action: AvisoAction): string | null =>
  action.kind === 'route' ? action.path : action.kind === 'url' ? appPathFromUrl(action.url, serverOrigins()) : null

function runAction(action: AvisoAction, { onClose, onOpen }: AnnouncementContentProps): void {
  const path = screenOf(action)
  if (path) {
    onOpen(path)
    return
  }
  onClose()
  if (action.kind === 'apoio') useApoioStore.getState().show()
  else if (action.kind === 'url') window.open(action.url, '_blank', 'noopener,noreferrer')
}

/** Aviso enviado pelo time tech, uma vez por aparelho (ADR 0093). */
function AvisoAnnouncement({ aviso, ...nav }: AnnouncementContentProps & { aviso: Aviso }): React.JSX.Element {
  const titleId = useId()
  const action = resolveTarget(aviso.button_target)
  return (
    <Modal open labelledBy={titleId} onClose={nav.onClose}>
      <AvisoCard
        titleId={titleId}
        title={aviso.title}
        text={aviso.text}
        imageSrc={avisoImageSrc(aviso)}
        buttonLabel={action ? aviso.button_label : ''}
        onClose={nav.onClose}
        onAction={() => action && runAction(action, nav)}
      />
    </Modal>
  )
}

export default AvisoAnnouncement
