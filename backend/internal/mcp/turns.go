package mcp

import (
	"context"
	"errors"
	"sync"
	"time"
)

// Quanto roda ao mesmo tempo. A VPS tem 4 GB e o banco, 20 conexões: sem isto,
// um token só ocuparia os dois.
const (
	toolsAtOnce     = 24
	toolsPerPerson  = 6
	imagesAtOnce    = 4
	imagesPerPerson = 1
	maxWaitForATurn = 20 * time.Second
)

var errBusy = errors.New("há chamadas demais ao mesmo tempo; espere as outras terminarem e repita")

// lane é uma fila com teto geral e por pessoa.
type lane struct {
	all       chan struct{}
	perPerson int
	mu        sync.Mutex
	people    map[string]*seat
}

// seat são as vagas de uma pessoa; users conta quem está nela ou esperando.
type seat struct {
	slots chan struct{}
	users int
}

func newLane(all, perPerson int) *lane {
	return &lane{all: make(chan struct{}, all), perPerson: perPerson, people: map[string]*seat{}}
}

// enter espera a vez. A vaga da pessoa vem antes da geral: quem abusa espera na
// própria fila, sem segurar a dos outros.
func (l *lane) enter(ctx context.Context, person string) (release func(), err error) {
	ctx, cancel := context.WithTimeout(ctx, maxWaitForATurn)
	defer cancel()
	mine := l.sit(person)
	if !take(ctx, mine.slots) {
		l.stand(person, mine)
		return nil, errBusy
	}
	if !take(ctx, l.all) {
		<-mine.slots
		l.stand(person, mine)
		return nil, errBusy
	}
	return func() {
		<-l.all
		<-mine.slots
		l.stand(person, mine)
	}, nil
}

func take(ctx context.Context, slots chan struct{}) bool {
	select {
	case slots <- struct{}{}:
		return true
	case <-ctx.Done():
		return false
	}
}

func (l *lane) sit(person string) *seat {
	l.mu.Lock()
	defer l.mu.Unlock()
	s, ok := l.people[person]
	if !ok {
		s = &seat{slots: make(chan struct{}, l.perPerson)}
		l.people[person] = s
	}
	s.users++
	return s
}

func (l *lane) stand(person string, s *seat) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if s.users--; s.users == 0 {
		delete(l.people, person)
	}
}

type turns struct{ tools, images *lane }

func newTurns() *turns {
	return &turns{tools: newLane(toolsAtOnce, toolsPerPerson), images: newLane(imagesAtOnce, imagesPerPerson)}
}

func (t *turns) image(ctx context.Context, person string) (func(), error) {
	return t.images.enter(ctx, person)
}
