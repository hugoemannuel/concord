/* eslint-disable @typescript-eslint/explicit-function-return-type -- CommonJS lido pelo electron-builder */
// Identidade do pacote da Microsoft Store (electron-builder.store.cjs): vem do
// Partner Center pelas variáveis de ambiente; sem elas, a de teste.

const TEST_IDENTITY = {
  identityName: 'Salinha.Teste',
  publisher: 'CN=SalinhaTeste',
  publisherDisplayName: 'Salinha (teste)'
}

const value = (env, key, fallback) => (env[key] ?? '').trim() || fallback

function storeIdentity(env) {
  const identity = {
    identityName: value(env, 'SALINHA_STORE_IDENTITY_NAME', TEST_IDENTITY.identityName),
    publisher: value(env, 'SALINHA_STORE_PUBLISHER', TEST_IDENTITY.publisher),
    publisherDisplayName: value(env, 'SALINHA_STORE_PUBLISHER_NAME', TEST_IDENTITY.publisherDisplayName)
  }
  // Mesmas regras do esquema do manifesto: falha aqui, não no makeappx.
  if (!/^[A-Za-z0-9.-]{3,50}$/.test(identity.identityName)) {
    throw new Error(`SALINHA_STORE_IDENTITY_NAME inválido: ${identity.identityName}`)
  }
  if (!/^CN=[^,]+/.test(identity.publisher)) {
    throw new Error(`SALINHA_STORE_PUBLISHER precisa começar com CN=: ${identity.publisher}`)
  }
  return identity
}

module.exports = { storeIdentity, TEST_IDENTITY }
