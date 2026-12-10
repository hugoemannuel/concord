import type { UpdateStatus } from '../../appUpdate/store/appUpdateStore'

/** Não abre por cima do aviso de atualização do APK nem enquanto ele baixa ou instala. */
export const canShowAnnouncement = (status: UpdateStatus, hasOffer: boolean): boolean => status === 'idle' && !hasOffer
