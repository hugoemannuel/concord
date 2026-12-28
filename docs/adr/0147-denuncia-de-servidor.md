# 0147. Servidor como terceiro alvo das denúncias, só para a equipe da Salinha

- Status: proposto
- Data: 2026-12-27
- Complementa: [0102](0102-denuncias-com-snapshot-de-evidencia.md), [0132](0132-aviso-e-punicao-pela-denuncia.md)

## Contexto

A issue #939 pede dois botões: um geral, para denunciar um servidor por conduta, e outro no "Perfil do servidor"
aberto pelo rank, para a imagem, a capa ou o nome. Hoje a denúncia só tem mensagem e perfil como alvo. Forças:

- o servidor aparece para quem não é membro (rank, tag, cartão), mas o perfil pode ser privado e o rank pode ocultá-lo:
  a denúncia não pode virar um jeito de descobrir se um servidor existe;
- quem administra o servidor é parte interessada;
- as ações da equipe (avisar, suspender, banir) valem para contas, e servidor não é conta;
- a capa e a imagem podem ser trocadas logo depois da denúncia.

## Opções consideradas

1. **Novo alvo `server` na mesma tabela, rota e janela (escolhida).** Os dois botões abrem a mesma denúncia, com motivos
   diferentes. Fila, aviso, punição e histórico continuam os mesmos.
2. **Denunciar o perfil do dono.** Nada a criar, mas mistura a conduta da pessoa com a do servidor e guardaria a prova
   errada.
3. **Tabela e tela próprias.** Separa bem, mas repete fila, resolução, aviso e punição.

## Decisão

- **Destino:** só `salinha`, garantido na validação e por um CHECK no banco. A administração do servidor não recebe a
  denúncia nem fica sabendo dela.
- **Motivos:** conduta usa os motivos de mensagem; aparência tem `server_icon`, `server_banner` e `server_name`. A API
  aceita os dois conjuntos: o foco é da tela, não do alvo.
- **Quem pode denunciar:** quem vê o servidor. A regra é a do cartão (membro, convidado ou perfil aberto). Com o perfil
  privado, vale o que o rank já mostra a todos, e o retrato guarda só o nome e a imagem (`limited`). Fora disso a
  resposta é 404, igual à de um servidor que não existe. O dono não denuncia o próprio servidor.
- **Uma aberta por pessoa e servidor**, seja qual for o motivo (índice único parcial).
- **Quem responde é o dono:** `reported_user_id` é o dono na hora da denúncia, então avisar, suspender e banir funcionam
  sem mudança. "Remover do perfil" não vale aqui, porque o perfil do dono não é o denunciado. A resposta a quem
  denunciou não diz quem é o dono, já que o cartão também não diz.
- **Não é má conduta da pessoa:** a contagem que aparece nos pedidos de entrada lê `conduct_records`, que a denúncia não
  toca. Um teste no banco trava isso.
- **Prova guardada:** a imagem entra em `MediaInUse` (mora junto das mídias de perfil), e a capa, a faixa e o fundo
  entram na faxina das imagens de servidor por `serverprofile.ImageRefs`. Se uma das consultas falhar, a faxina não
  apaga nada.

## Consequências

- Boas: um fluxo só para manter; a prova continua na fila mesmo com o servidor apagado.
- Ruins: a equipe ainda não troca a imagem nem o nome do servidor pela denúncia; avisa o dono ou usa o painel.
- Limites aceitos: apagar a conta do dono ainda apaga os arquivos dela, como já dizia a 0102 (os textos ficam no
  retrato). Se a posse mudar depois, a denúncia continua no dono da hora. As imagens de uma denúncia ficam no disco
  enquanto ela existir, mesmo finalizada.
- No celular os botões estão no menu e no perfil do servidor; lá não há rank de servidores nem a fila da equipe.
