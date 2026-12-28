---
name: atualizar-ajuda
description: Antes de abrir um PR, verifica se o diff altera comportamento visível ao usuário final e atualiza ou enriquece os artigos relacionados da Central de Ajuda (docs/ajuda/ e site/ajuda/).
argument-hint: "[opcional: foco ou arquivos alterados]"
---

# Atualizar Central de Ajuda antes do PR

Use esta skill **antes de abrir o PR** sempre que a mudança alterar algo que o
usuário final vê ou faz na Salinha.

## Quando rodar (e quando pular)

- **Rode** quando o diff adicionar, mudar ou remover: telas, menus, opções de
  configuração de conta ou servidor, fluxos de chat, voz, vídeo, transmissão de
  tela, amigos/DMs, convites, cargos/permissões, atalhos, notificações,
  privacidade ou comportamento do app desktop.
- **Pule** quando o diff for puramente interno (refatoração, infraestrutura,
  testes, observabilidade, correção interna sem mudança de uso). Diga numa linha
  por que pulou.

## Passos

1. **Inspecione o diff contra `origin/develop`**:
   ```bash
   git diff --stat origin/develop
   ```
   Identifique quais fluxos ou opções de usuário mudaram (e confira os nomes
   exatos de rótulos, botões e abas no código alterado).

2. **Localize os artigos relacionados em `docs/ajuda/`**:

   | Pasta | O que cobre |
   |---|---|
   | `docs/ajuda/basico/` | Primeiros passos, chat e mensagens, voz/vídeo/tela, amigos e DMs, convites |
   | `docs/ajuda/conta/` | Minha conta e segurança, perfis, aparência e temas, voz/vídeo/atalhos, notificações e privacidade, aplicativo desktop |
   | `docs/ajuda/servidores/` | Visão geral e expressões, canais e categorias, cargos e permissões, membros/convites/moderação, eventos/bots/webhooks/plugins |

   - Prefira **atualizar ou enriquecer** um artigo existente quando o recurso
     couber nele.
   - Se for um recurso grande que mereça página própria, crie o `.md` na
     categoria adequada e registre-o em
     [scripts/lib/ajudaDocs/catalog.mjs](../../../scripts/lib/ajudaDocs/catalog.mjs).

3. **Edite o Markdown seguindo o formato do gerador**
   ([scripts/lib/devDocs/markdown.mjs](../../../scripts/lib/devDocs/markdown.mjs)):
   - Linha 1: `# Título do artigo`, seguida de um parágrafo curto de resumo.
   - Use `##` para seções principais (viram o índice "Nesta página"), `###` para
     subseções, listas, tabelas, `**negrito**`, `` `código` `` e `>` para dicas
     ou avisos.
   - Sem frontmatter YAML e sem HTML bruto.
   - **Imagens / prints**: salve capturas em `site/ajuda/imagens/` (preferencialmente
     1920×1080, em WebP ou PNG, sem dados pessoais reais) e referencie em linha
     própria como `![Descrição objetiva da tela](/ajuda/imagens/nome-do-print.webp)`.
     O texto alternativo também vira a legenda visível abaixo da imagem.
   - Escreva em português claro e direto para o usuário final. Como é texto
     voltado ao usuário final, apresente o resumo do que mudou na doc para
     aprovação humana antes do PR.

4. **Regere `site/ajuda/` e valide**:
   ```bash
   node scripts/ajuda-docs.mjs
   node --test scripts/ajuda-docs.test.mjs
   ```
   Os arquivos gerados em `site/ajuda/` devem entrar no mesmo PR que os `.md` de
   `docs/ajuda/` para `scripts/ajuda-docs.test.mjs` ficar verde.
