import { parseManifest, type UpdateManifest } from '../lib/appUpdate'

// O android.json fica na release `android` do GitHub, ao lado do APK do site (ADR 0084). Trocável no build
// só para o teste manual (uma release de teste).
export const UPDATE_MANIFEST_URL =
  process.env.EXPO_PUBLIC_APP_UPDATE_URL || 'https://github.com/hugoemannuel/concord/releases/download/android/android.json'

/** O manifesto publicado, ou null (sem rede, erro ou arquivo inválido): a conferência nunca atrapalha o app. */
export async function fetchUpdateManifest(url: string = UPDATE_MANIFEST_URL): Promise<UpdateManifest | null> {
  try {
    const response = await fetch(url, { cache: 'no-store' })
    if (!response.ok) return null
    return parseManifest(await response.json())
  } catch {
    return null
  }
}
