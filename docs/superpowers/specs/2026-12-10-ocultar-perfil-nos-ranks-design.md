# Ocultar o perfil nos ranks

## Por quê

Cada pessoa decide se aparece com nome e foto nos ranks da Salinha: o de nível
(XP), o da campanha de apoio (Coração da Salinha) e qualquer rank que venha
depois. Hoje só existe a opção para servidores (#756).

## O que muda para a pessoa

- Em **Configurações → Privacidade** (desktop e app) há um interruptor
  "Aparecer nos ranks", **ligado por padrão**.
- Desligado, ela **continua na mesma posição**, mas todo mundo (inclusive ela)
  vê a linha como **"Pessoa oculta"**: sem nome, sem foto, sem @, sem abrir o
  perfil ao clicar. A própria posição continua na barra "Sua posição".
- Não perde nada: XP, posição e badges (Top 10 do nível 100, Coração da
  Salinha) continuam iguais. Só a exibição muda.

## Não-objetivos

- Não tira a pessoa do cálculo do rank (decisão do usuário: fica como "Pessoa
  oculta", ninguém sobe de posição).
- Não mexe no rank de servidores (não lista pessoas).
- Não esconde badges no perfil.

## Abordagens consideradas

- **A) Regra única no backend, aplicada por cada rank (escolhida).** Campo na
  conta + uma função compartilhada que mascara as linhas de quem se escondeu.
  Rank novo só chama a função.
- **B) Mascarar dentro de cada consulta SQL.** Menos código hoje, mas cada rank
  novo precisa lembrar de copiar a regra. Descartada por isso.

## Como fica

### Backend

- Migration `000245`: `users.show_in_rankings BOOLEAN NOT NULL DEFAULT true`.
- `user.Privacy` ganha `show_in_rankings`. No `PUT /users/me/privacy` o campo é
  **opcional** (ausente = mantém o valor): apps antigos, que mandam só os dois
  campos de hoje, não escondem ninguém sem querer.
- Pacote novo `internal/platform/rankprivacy` (ou `internal/rankprivacy`) com a
  regra: dado um conjunto de ids escondidos, mascara a linha (nome, @, foto e
  id vazios; `hidden: true`). Sem dependência de nenhum rank.
- **Rank de nível** (`level`): a consulta do top traz `show_in_rankings`; o
  `forViewer` mascara depois do cache. Trocar a opção limpa o cache do top
  (`Forget`, como no rank de servidores).
- **Rank de apoio** (`apoio`): `Profiles` e `Winners` trazem o campo; a
  máscara vale no `GET /apoio` e no aviso em tempo real `apoio:update`. Com a
  campanha aberta, trocar a opção manda um `apoio:update` novo.
- A linha mascarada mantém `position` (e no nível, `level`/`xp`).

### Desktop e app

- Interruptor na seção Privacidade, salvo pela rota que já existe.
- Linha "Pessoa oculta" no rank de pessoas (pódio e lista) e no top 10 do
  apoio: avatar genérico (ícone de `shared/ui/icons`), sem clique, chave da
  lista pela posição.
- App: interruptor + rank de pessoas. O rank de apoio do app está no PR #767
  (aberto); depois do merge dele, a linha "Pessoa oculta" entra lá também
  (mesmo PR do app, se #767 já estiver na develop, ou um PR curto depois).

## Textos (precisam de aprovação)

- Interruptor: **"Aparecer nos ranks"**
- Ajuda: **"Desligado, você continua na sua posição, mas aparece como Pessoa
  oculta, sem nome nem foto. Vale para todos os ranks, inclusive o da campanha
  de apoio."**
- Linha escondida: **"Pessoa oculta"**

## Fica com quem constrói

Nome exato do pacote, formato do evento de cache, ícone do avatar genérico,
testes (backend com banco de teste; desktop com `renderToStaticMarkup`; app
com testing-library).
