import Constants from 'expo-constants'

/** versionCode deste APK (carimbado pelo scripts/mobile-build.mjs), ou null se não houver. */
export function installedVersionCode(): number | null {
  return Constants.expoConfig?.android?.versionCode ?? null
}
