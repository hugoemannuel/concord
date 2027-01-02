// A versão do APK (versionName), a que a telemetria, os erros e o uso do app mandam ao servidor. Sai do versionCode
// carimbado pelo scripts/mobile-build.mjs: com ela fixa em 0.1.0, nenhum painel separava um build do outro.
// É JavaScript pelo mesmo motivo de withProguardRules.js. Os tipos ficam em appVersion.d.ts.

/** "0.1.4346" no APK de distribuição; "0.1.0" no build local sem número. */
function appVersion(versionCode) {
  return `0.1.${Number(versionCode) || 0}`
}

module.exports = { appVersion }
