package webhook

import (
	"context"
	"log"
	"time"
)

const (
	purgeEvery = time.Hour
	purgeBatch = 200
)

type purger interface {
	PurgeUsers(ctx context.Context, limit int) ([]*string, error)
}

// RunJanitor apaga, a cada hora, o usuário escondido (e a foto) dos webhooks que já
// foram apagados e não têm mais mensagem nenhuma.
func RunJanitor(ctx context.Context, store purger, avatars Avatars) {
	ticker := time.NewTicker(purgeEvery)
	defer ticker.Stop()
	for {
		purge(ctx, store, avatars)
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func purge(ctx context.Context, store purger, avatars Avatars) {
	photos, err := store.PurgeUsers(ctx, purgeBatch)
	if err != nil {
		log.Printf("[webhook] faxina: %v", err)
	}
	for _, url := range photos {
		avatars.RemoveMediaURL(url)
	}
}
