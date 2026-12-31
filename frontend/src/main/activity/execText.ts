import { execFile, type ExecFileOptions } from 'child_process'

/**
 * Roda um programa e devolve o que ele escreveu; null se ele falhou OU se o sistema nem o deixou abrir. Nesse
 * segundo caso (EPERM do antivírus, UNKNOWN sem recursos) o Node lança na hora em vez de avisar pelo callback.
 */
export function execText(file: string, args: readonly string[], options: ExecFileOptions = {}): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      execFile(file, args, options, (error, stdout) => resolve(error ? null : String(stdout)))
    } catch {
      resolve(null)
    }
  })
}
