// Próxima versão do app: um patch acima da já publicada no servidor. Para mudar
// de série (0.6 → 0.7), ponha a versão no frontend/package.json: maior que a
// publicada, sai exatamente ela; os deploys seguintes voltam a subir o patch.
//
//   node scripts/next-version.mjs <versão-publicada|-> <versão-do-package.json>
const parse = (v) => (/^\d+\.\d+\.\d+$/.test(v ?? '') ? v.split('.').map(Number) : null)
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

export function nextVersion(published, local) {
  const [last, chosen] = [parse(published), parse(local)]
  if (!last && !chosen) throw new Error('nenhuma versão válida')
  if (!last || (chosen && cmp(chosen, last) > 0)) return chosen.join('.')
  const [major, minor, patch] = last
  return `${major}.${minor}.${patch + 1}`
}

if (process.argv[1]?.endsWith('next-version.mjs')) {
  console.log(nextVersion(process.argv[2], process.argv[3]))
}
