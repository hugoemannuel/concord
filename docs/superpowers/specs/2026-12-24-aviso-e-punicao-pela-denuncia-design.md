# Avisar, suspender e banir a partir da denúncia

**Por quê:** perfis com alusão a assassinos vão contra as regras e o time só podia arquivar ou resolver a denúncia. O desenho
foi aprovado num protótipo clicável; as decisões técnicas estão no [ADR 0132](../../adr/0132-aviso-e-punicao-pela-denuncia.md).

## O time

- Abas da fila: Em aberto, Aguardando resposta, Resolvidas, Arquivadas.
- **Avisar a pessoa:** motivo (cada um traz uma mensagem pronta, editável), itens a mudar e prazo (24 horas, 3 ou 7 dias).
- **Remover do perfil:** avatar, banner, nota, frase do "digitando" e bio, também no perfil do servidor denunciado.
- **Suspender:** 1, 7 ou 30 dias, ou até o time liberar.
- **Banir:** sem data, com o destino de cada servidor (manter, passar ou apagar com confirmação).
- Punir não exige aviso antes. Dá para reativar a conta e reabrir a denúncia.

## A pessoa

- Recebe o aviso na DM do Salinha Bot, com "Me explicar" (uma vez, até 500 letras) e "Ajustar perfil". Quem denunciou não
  aparece. Depois do prazo ainda dá para se explicar, enquanto o time não decidir.
- Suspensa ou banida, lê o motivo no login. Banida, com e-mail confirmado, também recebe um e-mail.
- Avisada e não punida, recebe uma DM dizendo que o caso foi encerrado.

## Fora

Punição automática no fim do prazo, bloqueio por aparelho ou IP, recurso dentro do app e a fila do time no celular.
