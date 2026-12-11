import { Directory, File, Paths } from 'expo-file-system'
import { startActivityAsync } from 'expo-intent-launcher'
import type { UpdateManifest } from './appUpdate'

const apkName = (versionCode: number) => `salinha-${versionCode}.apk`
const APK_FILE = /^salinha-(\d+)\.apk(\.part)?$/

/**
 * Apaga do cache os APKs (e parciais) que não são da versão a instalar: ~65 MB cada, e o Android só limpa o
 * cache quando falta espaço. `keep` null apaga todos (já estou na versão mais nova).
 */
export function cleanupApks(keep: number | null): void {
  try {
    for (const entry of new Directory(Paths.cache).list()) {
      const match = APK_FILE.exec(entry.name)
      if (match && Number(match[1]) !== keep) entry.delete()
    }
  } catch {
    // Limpeza é só economia de espaço: falhar aqui não pode atrapalhar a atualização.
  }
}

/**
 * Baixa o APK da versão para o cache e devolve o URI `content://` para o instalador. Se aquela versão já foi
 * baixada, reaproveita. Baixa num `.part` e só renomeia no fim: no Android um download cortado deixa o arquivo
 * pela metade, e ele nunca pode passar por APK pronto.
 */
export async function downloadApk(manifest: UpdateManifest): Promise<string> {
  const name = apkName(manifest.versionCode)
  const apk = new File(Paths.cache, name)
  if (apk.exists) return apk.contentUri
  const part = new File(Paths.cache, `${name}.part`)
  if (part.exists) part.delete()
  await File.downloadFileAsync(manifest.apk, part, { idempotent: true })
  part.rename(name)
  return apk.contentUri
}

/** Abre a tela de instalação do Android (a pessoa confirma; nenhum app comum instala em silêncio). */
export async function openInstaller(contentUri: string): Promise<void> {
  await startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    type: 'application/vnd.android.package-archive',
    flags: 1 // FLAG_GRANT_READ_URI_PERMISSION: o instalador lê o arquivo do nosso cache.
  })
}
