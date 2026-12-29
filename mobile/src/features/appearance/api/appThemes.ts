// Cópia do desktop (frontend/src/renderer/src/features/appearance/api/appThemes.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'
import { uploadFile, type UploadFile } from '../../../shared/api/upload'
import type { CustomTheme } from '../lib/customThemes'

/** O que o servidor devolve (normalizeCustomThemes limpa). */
export interface AppThemesResponse {
  themes?: unknown
}

export function getAppThemes(): Promise<AppThemesResponse> {
  return request<AppThemesResponse>('/users/me/app-themes')
}

/** Troca a lista inteira de temas próprios da pessoa. */
export function saveAppThemes(themes: CustomTheme[]): Promise<AppThemesResponse> {
  return request<AppThemesResponse>('/users/me/app-themes', {
    method: 'PUT',
    body: JSON.stringify({ themes })
  })
}

/** Envia a imagem de fundo e devolve o endereço que o tema guarda em `image`. */
export async function uploadThemeImage(file: UploadFile): Promise<string> {
  return (await uploadFile<{ url: string }>('/users/me/app-themes/image', file)).url
}
