# Rank global

Veja o ranking das pessoas por XP e dos servidores por nível, entenda como cada um sobe e como aparecer ou ocultar sua participação.

## Como abrir

No rodapé da barra lateral de servidores, clique no ícone de diamante **Melhorias** e escolha o cartão **Rank global**. O caminho é o mesmo no computador e no celular. Quando você já tem posição, o cartão mostra o resumo "sua posição".

A tela tem duas abas: **Pessoas** e **Servidores**. No navegador, a aba Servidores fica no endereço `/ranking?aba=servidores`.

## Aba Pessoas

A aba Pessoas mostra o **top 100 por XP**, com o pódio dos 3 primeiros e a lista do 4º em diante, trazendo posição, XP e selo de nível. Clicar em uma pessoa abre o cartão de perfil dela.

![Rank global na aba Pessoas com pódio, classificação e sua posição](/ajuda/imagens/rank-pessoas.webp)

Na barra fixa do pé da tela aparece **Sua posição: #N**, mesmo quando você está fora do top 100. Quem ainda não tem XP vê **Fique em call para entrar no ranking**.

Só entram pessoas com XP, e apenas contas reais: bots ficam de fora.

## Aba Servidores

A aba Servidores mostra o **top 100 de servidores por nível do servidor**, também com pódio e lista. Membros de um servidor veem o nome e o ícone normais; para quem não é membro, um servidor que desligou a visibilidade aparece como **Servidor oculto**, sem nome nem ícone, mas mantém a mesma posição.

![Rank global na aba Servidores com pódio, lista e seus servidores no rodapé](/ajuda/imagens/rank-servidores.webp)

A faixa **Seus servidores** no rodapé mostra a posição dos servidores de que você participa e que entram no rank. Clicar no selo de nível de um servidor reproduz a animação daquele nível. Só entram no rank servidores que já têm XP.

### Visibilidade do servidor

Em **Configurações do servidor** → **Rank global** (exige **Gerenciar servidor** ou ser o dono), há a chave **Mostrar nome e ícone no rank global**, ligada por padrão. A tela mostra uma prévia de como quem não é membro vê o servidor no rank.

O servidor sempre entra no ranking pelo nível. Desligar a chave oculta apenas o nome e o ícone para quem não é membro; os membros continuam vendo tudo normal.

## Como o servidor ganha XP

O nível do servidor sobe com o que as pessoas fazem nele. O limite vale por pessoa, por fonte e por dia, e zera à meia-noite no horário de Brasília. Bots e visitantes não contam.

| O que cada pessoa faz | XP | Limite por dia |
|---|---|---|
| Membros novos | 50 XP cada | 1 vez só por pessoa |
| Mensagens | 2 XP cada | 100 XP |
| Figurinhas adicionadas | 10 XP cada | 50 XP |
| Sons adicionados | 10 XP cada | 50 XP |
| Tempo em call | 1 XP por minuto | 120 XP |
| Lives transmitidas | 1 XP por minuto | 60 XP |
| Lives assistidas | 1 XP por minuto | 60 XP |
| Call com 3 ou mais pessoas | 1 XP por minuto | 60 XP |

Membro novo conta uma vez só por pessoa: sair do servidor e voltar não repete o XP. Figurinhas e sons rendem XP ao serem **adicionados** ao servidor, não ao serem usados.

Cada nível do servidor custa mais que o anterior (`250·L² XP` para passar do nível L para o L+1) e não há nível máximo.

### O que não conta

- Mensagem igual à anterior, repetida em menos de 1 hora.
- Mensagem apagada em até 2 minutos: o XP dela é descontado.
- Figurinha ou som apagado em até 24 horas: o XP dele é descontado.
- Usar figurinhas e sons: o XP vem de adicionar novos ao servidor.
- Tempo em call mutado, ensurdecido, sem mais ninguém ouvindo ou depois de 10 minutos sem falar.
- Live sem mais ninguém ouvindo na call, ou assistida por quem está ensurdecido.
- Eventos e bônus de XP: eles valem só para o nível pessoal, não para o nível do servidor.

## Detalhes do nível do servidor

Clique no nome do servidor no topo e escolha **Nível do servidor** para abrir o detalhamento: barra de progresso, últimos 7 dias por fonte de XP e a tabela **Como o servidor ganha XP**. No celular, toque no nome do servidor e no cartão de nível, no topo do menu.

Nas **Configurações do servidor**, a seção **Nível** é somente leitura e aparece para quem abre qualquer seção de gerenciamento ou moderação. Já **Estatísticas** mostra totais agregados do servidor, sem expor quem fez cada coisa. Além dos gráficos, dá para usar **Ver os dias em tabela** e **Ver os horários em tabela**.

## Privacidade das pessoas

Em **Configurações de usuário** → **Privacidade e segurança** → **Aparecer nos ranks**, você pode desligar sua exibição nos rankings. Desligado, você continua na mesma posição, mas aparece como **Pessoa oculta**, sem nome nem foto, em todos os ranks, inclusive o da campanha de apoio.

Veja mais em [Notificações e privacidade](/ajuda/conta/notificacoes-e-privacidade/) e entenda o XP pessoal em [Níveis, XP e conquistas](/ajuda/diversao/niveis-xp-e-conquistas/).
