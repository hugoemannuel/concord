package push

import (
	"context"
	"log"
	"sync"
	"time"

	"gin-quickstart/backend/internal/platform/fcm"
)

// Notificação para muita gente (@all, cargo, grupo grande). Um envio leva uns 60 ms:
// um de cada vez, o @all do servidor oficial passava dos 20 s do sendTimeout, e
// quem ficava para o fim da fila (sempre os mesmos, porque ela é ordenada pelo id)
// não era avisado. Em 29/12/2026 foram 988 avisos perdidos em três @all.
const (
	// broadcastWorkers: envios ao mesmo tempo. A rede do Google aguenta mais; o
	// limite é não disputar a máquina com a voz.
	broadcastWorkers = 8
	// broadcastMin: até tantas pessoas, um de cada vez.
	broadcastMin     = 8
	broadcastTimeout = 2 * time.Minute
)

// deliverAll manda a mesma notificação a todos.
func (n *Notifier) deliverAll(ctx context.Context, userIDs []string, m fcm.Message) {
	n.deliverEach(ctx, userIDs, func(string) fcm.Message { return m })
}

// deliverEach: os tokens de todos numa consulta, e um envio por aparelho com a
// notificação de cada pessoa.
func (n *Notifier) deliverEach(ctx context.Context, userIDs []string, messageFor func(userID string) fcm.Message) {
	if len(userIDs) == 0 {
		return
	}
	tokens, err := n.Tokens.TokensForUsers(ctx, userIDs)
	if err != nil {
		log.Printf("[push] tokens de %d pessoas: %v", len(userIDs), err)
		return
	}
	if len(tokens) <= broadcastMin {
		for _, id := range userIDs {
			n.sendTo(ctx, id, tokens[id], messageFor(id))
		}
		return
	}
	// O prazo de um envio comum não serve para centenas.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), broadcastTimeout)
	defer cancel()
	inParallel(userIDs, broadcastWorkers, func(id string) { n.sendTo(ctx, id, tokens[id], messageFor(id)) })
}

// inParallel roda do para cada item, com até workers ao mesmo tempo, e espera todos.
func inParallel(items []string, workers int, do func(string)) {
	queue := make(chan string)
	var wg sync.WaitGroup
	for range min(workers, len(items)) {
		wg.Go(func() {
			for item := range queue {
				do(item)
			}
		})
	}
	for _, item := range items {
		queue <- item
	}
	close(queue)
	wg.Wait()
}
