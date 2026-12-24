# Documentação para desenvolvedores e para IA (`/dev`)

Meta: quem não programa, quem usa IA e quem programa fazem um bot, um webhook, um plugin e um conjunto de
regras sem perguntar nada a ninguém. A documentação não pode mentir: o que dá para gerar é gerado, e o que
é código roda em teste.

## Padrões comparados

1. **Gerador de site pronto** (Docusaurus, VitePress): busca e navegação de graça, mas é dependência nova e
   uma etapa de build no deploy, que hoje só copia `site/`.
2. **HTML escrito à mão**, como `site/index.html`: sem ferramenta, mas o texto existiria duas vezes (página e
   `llms-full.txt`) e divergiria.
3. **Markdown no repo e um gerador nosso, com o resultado commitado** (o `openapi.json` e o `concordDsp.wasm`
   já seguem a ideia de "gerado, commitado e conferido por teste"). **Escolhido**: uma fonte só, sem
   dependência, e o deploy não muda.

## Peças

| Peça | Fonte | Sai em | Quem confere |
|---|---|---|---|
| Referência | tabela `apiaccess` + `internal/apidoc` | `site/dev/openapi.json` (`go run ./cmd openapi`) | teste Go compara o arquivo; teste no `cmd` compara com o roteador |
| Páginas | `docs/dev/*.md` | `site/dev/<página>/index.html` e `site/dev/<página>.md` | `scripts/dev-docs.test.mjs` |
| Para IA | as mesmas páginas | `llms.txt`, `llms-full.txt`, busca | idem |
| Plugins para IA | `features/plugins/lib/ai/prompt.ts` | trecho da página de plugins | idem (gerado do arquivo) |
| Regras | `internal/botrules/regras.schema.json` | `site/dev/regras.schema.json` | idem |
| SDK | `site/dev/salinha.js` e `salinha.d.ts` | o próprio | `salinha.test.mjs` (servidor de mentira) |
| Exemplos | `site/dev/exemplos/` | o próprio e dentro das páginas | `scripts/dev-exemplos.test.mjs` (backend de verdade) |

## Ordem

1. `internal/apidoc` e o comando `openapi`.
2. SDK com TDD, tipos e o exemplo em Python.
3. Os cinco exemplos e o teste que sobe o backend.
4. Gerador, estilo, páginas, busca, copiar para a IA.
5. Links no site e no app; `HOSPEDAGEM.md`; nota de novidades.
6. Bot sem código, quando a tarefa semcodigo entrar.
7. Prova com um agente que só lê o `llms-full.txt`; corrigir até passar.
8. Revisão por agente de contexto limpo e `affected-tests pr`.
