// As ferramentas do Android SDK (build-tools) que os scripts do APK chamam.
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import path from 'node:path'

export const newestVersion = (versions) => [...versions].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)

export const aapt2Name = (platform) => (platform === 'win32' ? 'aapt2.exe' : 'aapt2')

/** A pasta build-tools mais nova do SDK instalado. */
export function buildToolsDir(env = process.env) {
  const tools = path.join(env.ANDROID_HOME ?? env.ANDROID_SDK_ROOT ?? '', 'build-tools')
  return path.join(tools, newestVersion(readdirSync(tools)))
}

/**
 * O manifest que está dentro do APK, já com o que as bibliotecas somaram no merge do Gradle. Sem shell: no Windows,
 * um caminho com espaço quebraria no cmd.
 */
export function apkManifest(apk) {
  const aapt2 = path.join(buildToolsDir(), aapt2Name(process.platform))
  return execFileSync(aapt2, ['dump', 'xmltree', '--file', 'AndroidManifest.xml', apk], { encoding: 'utf8', maxBuffer: 64 << 20 })
}
