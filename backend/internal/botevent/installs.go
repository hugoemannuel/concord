package botevent

import (
	"context"
	"log"
	"slices"
	"sync"
	"time"
)

// Installs sabe, em memória, que bots estão em cada servidor. Muda com os próprios
// eventos de entrada e saída e relê o banco de tempos em tempos.
type Installs struct {
	store   InstallStore
	mu      sync.RWMutex
	servers map[string][]string
	changes uint64
}

type InstallStore interface {
	// AllInstalls: servidor -> bots.
	AllInstalls(ctx context.Context) (map[string][]string, error)
}

func newInstalls(store InstallStore) *Installs {
	return &Installs{store: store, servers: map[string][]string{}}
}

// Reload relê o banco. Uma entrada ou saída no meio da leitura vale mais que ela.
func (i *Installs) Reload(ctx context.Context) error {
	i.mu.RLock()
	before := i.changes
	i.mu.RUnlock()
	servers, err := i.store.AllInstalls(ctx)
	if err != nil {
		return err
	}
	i.mu.Lock()
	defer i.mu.Unlock()
	if i.changes == before {
		i.servers = servers
	}
	return nil
}

func (i *Installs) run(ctx context.Context, every time.Duration) {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if err := i.Reload(ctx); err != nil && ctx.Err() == nil {
				log.Printf("[botevent] reler as instalações: %v", err)
			}
		}
	}
}

// In: os bots do servidor.
func (i *Installs) In(serverID string) []string {
	i.mu.RLock()
	defer i.mu.RUnlock()
	return slices.Clone(i.servers[serverID])
}

func (i *Installs) add(serverID, botID string) {
	i.mu.Lock()
	defer i.mu.Unlock()
	i.changes++
	if !slices.Contains(i.servers[serverID], botID) {
		i.servers[serverID] = append(slices.Clone(i.servers[serverID]), botID)
	}
}

// remove diz se o bot estava no servidor.
func (i *Installs) remove(serverID, botID string) bool {
	i.mu.Lock()
	defer i.mu.Unlock()
	bots := i.servers[serverID]
	at := slices.Index(bots, botID)
	if at < 0 {
		return false
	}
	i.changes++
	if len(bots) == 1 {
		delete(i.servers, serverID)
		return true
	}
	i.servers[serverID] = slices.Delete(slices.Clone(bots), at, at+1)
	return true
}

// dropServer esquece o servidor e devolve os bots que estavam nele.
func (i *Installs) dropServer(serverID string) []string {
	i.mu.Lock()
	defer i.mu.Unlock()
	bots := i.servers[serverID]
	if bots != nil {
		i.changes++
		delete(i.servers, serverID)
	}
	return bots
}
