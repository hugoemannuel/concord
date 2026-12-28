import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'

/** Uma ação do Maestro que não deu certo: o motivo do servidor (quando ele diz) ou o aviso de sempre. */
export const musicFailed = (err: unknown): void => showToast(err instanceof ApiError && err.message ? err.message : 'Falha na operação.', 'error')
