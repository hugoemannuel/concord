import { useId } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import Modal from '../../../shared/ui/Modal'
import { imageOrigin } from '../../appearance/lib/themeImage'
import { serverOrigins } from '../../servers/lib/appInviteLink'
import { useApoioStore } from '../../apoio/store/apoioStore'
import type { Aviso } from '../api/avisos'
import { avisoBadgeLabel, resolveTarget, type AvisoAction } from '../lib/avisos'
import type { AnnouncementContentProps } from '../lib/types'
import AvisoCard from './AvisoCard'

const ORIGIN = imageOrigin(API_BASE_URL)

export const avisoImageSrc = (a: Pick<Aviso, 'image_url'>): string => (a.image_url ? `${ORIGIN}${a.image_url}` : '')

function runAction(action: AvisoAction, { onClose, onOpen }: AnnouncementContentProps): void {
  if (action.kind === 'route') {
    onOpen(action.path)
    return
  }
  onClose()
  if (action.kind === 'apoio') useApoioStore.getState().show()
  else window.open(action.url, '_blank', 'noopener,noreferrer')
}

/** Aviso enviado pelo time tech, uma vez por aparelho (ADR 0093). */
function AvisoAnnouncement({ aviso, ...nav }: AnnouncementContentProps & { aviso: Aviso }): React.JSX.Element {
  const titleId = useId()
  const action = resolveTarget(aviso.button_target, serverOrigins())
  return (
    <Modal open labelledBy={titleId} onClose={nav.onClose}>
      <AvisoCard
        titleId={titleId}
        badge={avisoBadgeLabel(aviso)}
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
