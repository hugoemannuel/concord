import Constants from 'expo-constants'

/** versionCode deste APK (carimbado pelo scripts/mobile-build.mjs), ou null se não houver. */
export function installedVersionCode(): number | null {
  return Constants.expoConfig?.android?.versionCode ?? null
}

/**
 * Build de desenvolvimento (Metro): a versão vem do manifesto do Metro (sempre 1), então ele sempre acharia
 * atualização e tentaria instalar o APK de produção por cima do de debug. Não confere nada.
 */
export const isDevBuild = (): boolean => __DEV__
