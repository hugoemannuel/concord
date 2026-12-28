// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/glossary.ts): mantenha os dois iguais.
// As explicações dos termos da aba (o "i" ao lado de cada um).

export const GLOSSARY = {
  p50: 'Metade levou menos tempo que isto. É o que a maioria das pessoas sente. Também chamado de mediana ou p50.',
  p95: 'De cada 100, 95 levaram menos tempo que isto; os 5 mais lentos passaram. Mostra o incômodo que a média esconde. Também chamado de p95.',
  p99: 'De cada 100, só 1 demorou mais que isto. Sobe primeiro quando algo começa a engasgar. Também chamado de p99.',
  pedidos:
    'Quantas vezes o app chamou o servidor, dividido pelos minutos medidos. Minuto sem medição não entra na conta.',
  falhas: 'Pedidos em que o servidor errou (respostas 500 a 599). É defeito nosso.',
  recusas:
    'Pedidos que o servidor recusou (respostas 400 a 499): sem login, sem permissão, não encontrado. Costuma ser normal; um salto pode ser um defeito no app.',
  banco: 'Quanto de cada pedido foi gasto esperando o banco de dados, em média.',
  consultasPorPedido: 'Quantas vezes, em média, cada pedido foi ao banco de dados.',
  tempoTotal:
    'A fatia desta rota no tempo de todas as rotas somadas. Uma rota rápida, mas muito usada, pode pesar mais que uma lenta e rara.',
  agonia:
    'De 1 a 4: junta o peso da rota no tempo total com a demora dos pedidos mais lentos. Arrumar uma rota com nota alta melhora mais o servidor.',
  repetida:
    'A mesma consulta rodou 3 vezes ou mais num pedido só (o chamado N+1): em geral, uma busca para cada item de uma lista. Buscar todos de uma vez deixa a rota mais rápida.',
  exemplos:
    'De 5 em 5 minutos o servidor guarda alguns pedidos de cada rota: um rápido, um típico, o mais lento e as falhas. Só o formato das consultas é guardado, nunca os valores.',
  consultaTempo:
    'A fatia desta consulta em todo o tempo que o servidor esperou pelo banco no período.',
  desenhos:
    'Cada vez que uma parte do app é montada ou atualizada na tela da pessoa (um render do React).',
  engasgos:
    'Desenhos que passaram de 16 ms. Acima disso o app perde um quadro, e a pessoa pode ver a tela travar.',
  memo: 'Quanto trabalho o app evitou por reaproveitar o que não mudou desde o desenho anterior.',
  camadas:
    'Banco: esperando consultas. Serviços de fora: esperando outros servidores. Código: todo o resto do pedido.'
} as const

export type Term = keyof typeof GLOSSARY
