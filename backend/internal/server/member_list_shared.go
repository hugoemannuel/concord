package server

import (
	"context"
	"fmt"
	"log"
	"runtime/debug"
	"sync"
	"time"
)

// memberListTimeout: prazo de uma leitura dividida (não é de um pedido só).
const memberListTimeout = 15 * time.Second

// sharedMemberList junta os pedidos da mesma lista. Num reinício ou numa rajada
// de avisos, dezenas de apps pedem os membros do servidor oficial no mesmo
// segundo, e cada um ocupava uma das 20 conexões do banco por 100 ms.
//
// Por servidor há no máximo uma leitura no banco e uma na fila. Quem chega com
// uma leitura em andamento não pega carona nela (ela pode ter começado antes de
// uma mudança que a pessoa acabou de fazer): espera a próxima, que começa
// depois do pedido e serve a todos os que estavam esperando. Só a lista grande
// fica guardada, por poucos segundos (member_list_recent.go).
type sharedMemberList struct {
	load   func(ctx context.Context, serverID string) ([]ServerMember, error)
	recent *recentMemberLists

	mu      sync.Mutex
	running map[string]bool
	next    map[string]*memberListRead
}

// memberListRead: done fecha quando members e err valem. Os membros são
// compartilhados entre os pedidos: só leitura.
type memberListRead struct {
	done    chan struct{}
	members []ServerMember
	err     error
}

func newSharedMemberList(load func(ctx context.Context, serverID string) ([]ServerMember, error)) *sharedMemberList {
	return &sharedMemberList{load: load, recent: newRecentMemberLists(), running: map[string]bool{}, next: map[string]*memberListRead{}}
}

func (l *sharedMemberList) List(ctx context.Context, serverID string) ([]ServerMember, error) {
	if members, ok := l.recent.get(serverID); ok {
		return members, nil
	}
	read := l.join(ctx, serverID)
	select {
	case <-read.done:
		return read.members, read.err
	case <-ctx.Done():
		return nil, ctx.Err()
	}
}

// join entra na próxima leitura do servidor (e a dispara, se não há nenhuma rodando).
func (l *sharedMemberList) join(ctx context.Context, serverID string) *memberListRead {
	l.mu.Lock()
	defer l.mu.Unlock()
	if read, ok := l.next[serverID]; ok {
		return read
	}
	read := &memberListRead{done: make(chan struct{})}
	l.next[serverID] = read
	if !l.running[serverID] {
		l.running[serverID] = true
		// Sem o cancelamento do pedido: se ele desistir, os outros seguem esperando.
		go l.run(context.WithoutCancel(ctx), serverID)
	}
	return read
}

// run lê enquanto houver alguém na fila do servidor.
func (l *sharedMemberList) run(ctx context.Context, serverID string) {
	for {
		read := l.take(serverID)
		if read == nil {
			return
		}
		l.fill(ctx, serverID, read)
	}
}

// take tira a próxima leitura da fila (nil = ninguém esperando: acabou).
func (l *sharedMemberList) take(serverID string) *memberListRead {
	l.mu.Lock()
	defer l.mu.Unlock()
	read := l.next[serverID]
	delete(l.next, serverID)
	if read == nil {
		delete(l.running, serverID)
	}
	return read
}

func (l *sharedMemberList) fill(ctx context.Context, serverID string, read *memberListRead) {
	defer close(read.done)
	// Fora do pedido não há o recovery do gin: um panic aqui derrubaria o processo.
	defer func() {
		if p := recover(); p != nil {
			log.Printf("[server] panic lendo os membros: %v\n%s", p, debug.Stack())
			read.err = fmt.Errorf("ler membros: panic: %v", p)
		}
	}()
	ctx, cancel := context.WithTimeout(ctx, memberListTimeout)
	defer cancel()
	gen := l.recent.generation(serverID)
	read.members, read.err = l.load(ctx, serverID)
	if read.err == nil {
		l.recent.keep(serverID, gen, read.members)
	}
}
