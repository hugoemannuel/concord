/**
 * Pontos na tela: R$ 1 = 1 ponto e o servidor guarda tudo em centavos (1
 * ponto = 100). Inteiro sem casas ("1.000"), fração com até duas ("112,58").
 * Puro; os palpites usam o mesmo.
 */
const MONEY = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

/** O preço, em reais: 1000 → "R$ 10,00"; -400 → "-R$ 4,00". */
export function formatBRL(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  return `${sign}R$ ${MONEY.format(Math.abs(cents) / 100)}`
}

const NUMBER = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

/** O sinal de menos tipográfico (o "-" do teclado fica curto ao lado do número). */
const MINUS = '−'

/** 11258 → "112,58"; -1000 → "−10" (só o número, sem a palavra). */
export function pontosNumero(cents: number): string {
  const text = NUMBER.format(Math.abs(cents) / 100)
  return cents < 0 ? `${MINUS}${text}` : text
}

/** "1 ponto", "−1 ponto"; o resto no plural ("0 pontos", "3,5 pontos"). */
export function formatPontos(cents: number): string {
  return `${pontosNumero(cents)} ${Math.abs(cents) === 100 ? 'ponto' : 'pontos'}`
}

/** Valor do extrato: entrada com "+", saída com "−". */
export function signedPontos(cents: number): string {
  return `${cents > 0 ? '+' : ''}${formatPontos(cents)}`
}

/** A compra: o que recebe e o que paga ("25 pontos · R$ 25,00"). */
export function pontosEPreco(cents: number): string {
  return `${formatPontos(cents)} · ${formatBRL(cents)}`
}
