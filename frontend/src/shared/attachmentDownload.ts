/** Como terminou o download de um anexo: salvo, a pessoa desistiu, ou caiu. */
export type DownloadOutcome = 'completed' | 'cancelled' | 'interrupted'
