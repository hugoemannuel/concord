package typingstyle

import (
	"gin-quickstart/backend/internal/friendship"
	"gin-quickstart/backend/internal/user"
)

// BlockWatch repassa os eventos de amizade e, no bloqueio e no desbloqueio,
// esquece a cópia de quem foi bloqueado: ela traz quem não pode ver a frase.
type BlockWatch struct {
	friendship.EventPublisher
	memory memory
}

func WatchBlocks(next friendship.EventPublisher, memory memory) *BlockWatch {
	return &BlockWatch{EventPublisher: next, memory: memory}
}

func (w *BlockWatch) PublishUserBlocked(blockerID string, blocked *user.User) {
	w.memory.Forget(blocked.ID)
	w.EventPublisher.PublishUserBlocked(blockerID, blocked)
}

func (w *BlockWatch) PublishUserUnblocked(blockerID string, unblocked *user.User) {
	w.memory.Forget(unblocked.ID)
	w.EventPublisher.PublishUserUnblocked(blockerID, unblocked)
}
