## O que muda

<!-- Uma ou duas frases. Bug: qual era a causa raiz. -->

## Como testar

<!-- Passos para conferir na mão + comandos rodados. -->

- [ ] `node scripts/affected-tests.mjs pr` verde (cole o resumo abaixo)

## CRAP (limite 15)

<details><summary>Antes (<code>node scripts/crap.mjs --files ...</code>)</summary>

```
cole aqui
```
</details>

<details><summary>Depois (<code>node scripts/crap.mjs</code>)</summary>

```
cole aqui
```
</details>

## Arquitetura

- [ ] Arquivos novos na pasta da feature/domínio (`node scripts/check-structure.mjs` verde)
- [ ] God files tocados saíram menores
- [ ] Lazy loading respeitado em rotas secundárias, modais e assets pesados (`node scripts/check-lazy.mjs` verde)
- ADR: <!-- link, ou "segue o padrão existente" -->

## UI (se houver)

- [ ] Responsivo conferido em 360, 768 e 1280 px (prints abaixo)
- [ ] Revisado com a skill `web-design-guidelines`
