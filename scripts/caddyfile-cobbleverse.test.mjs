// O pacote de mods e o instalador do Cobbleverse ficam em /opt/concord/cobbleverse,
// fora de site/ (que o deploy recria). O .bat tem que sair como download: sem o
// Content-Disposition o navegador mostra o texto do instalador em vez de baixar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function blocoDoSite() {
  const texto = readFileSync(new URL('../deploy/Caddyfile', import.meta.url), 'utf8');
  // do "salinha.bhrx.com.br {" até o primeiro "}" na coluna 0 (tolera CRLF)
  const bloco = texto.replace(/\r\n/g, '\n').match(/^salinha\.bhrx\.com\.br \{\n[\s\S]*?\n\}/m);
  assert.ok(bloco, 'faltou o bloco salinha.bhrx.com.br { ... }');
  return bloco[0];
}

test('deploy/Caddyfile serve /cobbleverse/* de /opt/concord/cobbleverse', () => {
  const rota = blocoDoSite().match(/^\thandle \/cobbleverse\/\* \{\n([\s\S]*?)\n\t\}/m);
  assert.ok(rota, 'faltou o handle /cobbleverse/* no bloco do site');
  assert.match(rota[1], /^\s*root \* \/opt\/concord\s*$/m);
  assert.match(rota[1], /^\s*file_server\s*$/m);
});

test('deploy/Caddyfile atende /cobbleverse/* antes do handle geral do site', () => {
  const bloco = blocoDoSite();
  const rota = bloco.indexOf('handle /cobbleverse/* {');
  const geral = bloco.search(/^\thandle \{$/m);
  assert.ok(rota !== -1 && geral !== -1 && rota < geral);
});

test('deploy/Caddyfile manda o instalador .bat como download', () => {
  const bloco = blocoDoSite();
  const nome = bloco.match(/^\s*@(\w+) path_regexp \^\/cobbleverse\/\[\^\/\]\+\\\.bat\$\s*$/m);
  assert.ok(nome, 'faltou o matcher do .bat em /cobbleverse/');
  assert.match(bloco, new RegExp(`^\\s*header @${nome[1]} Content-Disposition attachment\\s*$`, 'm'));
  assert.match(bloco, new RegExp(`^\\s*header @${nome[1]} Content-Type application/octet-stream\\s*$`, 'm'));
});
