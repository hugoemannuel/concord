import { assistir } from './assiste'
import { transmitir } from './transmite'

void window.bancada.cenario().then(async (c) => {
  try {
    await (c.papel === 'transmite' ? transmitir(c) : assistir(c))
  } catch (erro) {
    window.bancada.log(`ERRO ${c.papel}: ${String(erro)}`)
  }
})
