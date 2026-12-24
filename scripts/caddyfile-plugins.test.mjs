// Os plugins rodam em iframe isolado (origem opaca): os módulos .js só
// carregam se /plugins/* sair com Access-Control-Allow-Origin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const linha = /^\s*(#\s*)?header\s+\/plugins\/\*\s+Access-Control-Allow-Origin\s+\*\s*$/m;

test('deploy/Caddyfile manda CORS em /plugins/* dentro do bloco do site', () => {
  const texto = readFileSync(new URL('../deploy/Caddyfile', import.meta.url), 'utf8');
  // do "salinha.bhrx.com.br {" até o primeiro "}" na coluna 0 (tolera CRLF)
  const bloco = texto.replace(/\r\n/g, '\n').match(/^salinha\.bhrx\.com\.br \{\n[\s\S]*?\n\}/m);
  assert.ok(bloco, 'faltou o bloco salinha.bhrx.com.br { ... }');
  assert.match(bloco[0], /^\s*header\s+\/plugins\/\*\s+Access-Control-Allow-Origin\s+\*\s*$/m);
});

test('deploy/Caddyfile.modelo traz o mesmo cabeçalho (comentado)', () => {
  const texto = readFileSync(new URL('../deploy/Caddyfile.modelo', import.meta.url), 'utf8');
  assert.match(texto, linha);
});

// A página de um plugin guardado na Salinha (/api/plugin-pages/*) abre num iframe do
// próprio app web: com X-Frame-Options DENY ela não aparece. Quem pode mostrá-la está
// no frame-ancestors que o backend manda; o resto do endereço continua com o DENY.
const semComentarios = (texto) => texto.replace(/\r\n/g, '\n').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');

for (const nome of ['Caddyfile', 'Caddyfile.modelo']) {
  test(`deploy/${nome}: X-Frame-Options DENY em tudo, menos nas páginas de plugin`, () => {
    const texto = semComentarios(readFileSync(new URL(`../deploy/${nome}`, import.meta.url), 'utf8'));
    const usos = [...texto.matchAll(/^.*X-Frame-Options.*$/gm)].map((m) => m[0].trim());
    assert.deepEqual(usos, ['header @fora_de_iframe X-Frame-Options DENY']);
    assert.match(texto, /^\t@fora_de_iframe not path \/api\/plugin-pages\/\*$/m);
  });
}
