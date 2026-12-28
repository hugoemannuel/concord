import { request } from '../../../shared/api/client'

/** Miniatura da transmissão (base64 do JPEG); image null = pedida, ainda não chegou. */
export const getScreenPreview = (callId: string, userId: string): Promise<{ image: string | null }> =>
  request<{ image: string | null }>(`/calls/${encodeURIComponent(callId)}/screen-preview/${encodeURIComponent(userId)}`)
