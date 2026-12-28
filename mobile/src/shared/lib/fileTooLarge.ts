// Aviso de arquivo acima do limite: diz que é grande demais, quanto ele tem e quanto cabe.
const MB = 1024 * 1024

/** Arredonda para cima: recusado por pouco não aparece com o tamanho do limite. */
const inMB = (bytes: number): string => `${String(Math.ceil((bytes / MB) * 10) / 10).replace('.', ',')} MB`

/** what: "esse GIF", "essa imagem". Sem o tamanho (recusa do servidor), diz só o limite. */
export function fileTooLarge(limit: number, what?: string, size?: number): string {
  if (!what || !size) return `Arquivo muito grande: o limite é ${inMB(limit)}.`
  return `Arquivo muito grande: ${what} tem ${inMB(size)} e o limite é ${inMB(limit)}.`
}
