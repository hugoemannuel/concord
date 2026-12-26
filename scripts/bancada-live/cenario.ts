export interface Cenario {
  papel: 'transmite' | 'assiste'
  url: string
  token: string
  hwnd: string
  codec: string
  bruto: boolean
  largura: number
  altura: number
  fps: number
  bitrate: number
  aquecer: number
  medir: number
  /** Pede só a camada de 720p. */
  baixa?: boolean
  /** Só recebe, sem decodificar nem mostrar: não gasta a placa deste PC (jogo.mjs). */
  descartar?: boolean
  dump: string | null
}

declare global {
  interface Window {
    bancada: {
      cenario(): Promise<Cenario>
      cpu(): Promise<number>
      log(linha: string): void
      quadros(bytes: Uint8Array): void
      resultado(r: Record<string, unknown>): void
    }
  }
}
