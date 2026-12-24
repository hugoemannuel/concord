import { request } from '../../../shared/api/client'
import type { NameplateMode } from '../../../shared/lib/cosmetics'
import type { User } from '../../auth/store/authStore'

/** Grava o preset da moldura do avatar (null tira). */
export function setDecoration(presetId: string | null): Promise<User> {
  if (!presetId) return request<User>('/users/me/decoration', { method: 'DELETE' })
  return request<User>('/users/me/decoration', { method: 'PUT', body: JSON.stringify({ preset_id: presetId }) })
}

/** Liga ou desliga a faixa, ou troca entre o banner e a imagem própria. */
export function setNameplateMode(mode: NameplateMode): Promise<User> {
  return request<User>('/users/me/nameplate-mode', { method: 'PUT', body: JSON.stringify({ mode }) })
}
