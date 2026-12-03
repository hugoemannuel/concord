package riot

// matchV5Queues: as filas cujo resultado a Riot publica no match-v5 e que
// o modo automático do palpite aceita (lista pública das filas:
// https://static.developer.riotgames.com/docs/lol/queues.json). Só as
// filas com matchmaking de sempre em Summoner's Rift e no ARAM; fila de
// evento, de bots ou que a lista não traz fica de fora: a partida nunca
// aparece no match-v5 e o palpite ficaria preso até desistir (3 h).
var matchV5Queues = map[int]bool{
	400: true, // escolha alternada
	420: true, // ranqueada solo/duo
	430: true, // às cegas
	440: true, // ranqueada flex
	450: true, // ARAM
	490: true, // partida rápida (quickplay)
	700: true, // Clash
}

// customGame: o gameType da partida personalizada no spectator-v5.
const customGame = "CUSTOM_GAME"

// settlesInMatchV5: a partida (fila e tipo do spectator-v5) terá resultado
// no match-v5.
func settlesInMatchV5(queue int, gameType string) bool {
	return matchV5Queues[queue] && gameType != customGame
}
