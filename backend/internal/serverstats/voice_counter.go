package serverstats

import (
	"context"
	"log"
	"time"

	"gin-quickstart/backend/internal/call"
)

const (
	// flushEvery: ticks entre gravações do tempo em voz (1 min).
	flushEvery = 6
	// flushTimeout: prazo de uma gravação (a do desligamento inclusive).
	flushTimeout = 5 * time.Second
)

// CallSource são as fotos das calls com quem está AFK em Away (call.AFK).
type CallSource interface {
	CallSnapshots() []call.CallSnapshot
}

type voiceStore interface {
	AddVoice(ctx context.Context, times []voiceTime) error
}

// VoiceCounter anota o tempo em voz, que não tem histórico no banco.
type VoiceCounter struct {
	calls   CallSource
	store   voiceStore
	tracker *voiceTracker
	ticks   int
}

func NewVoiceCounter(calls CallSource, store voiceStore) *VoiceCounter {
	return &VoiceCounter{calls: calls, store: store, tracker: newVoiceTracker(time.Now())}
}

// Run conta até ctx acabar; no fim grava o último minuto.
func (v *VoiceCounter) Run(ctx context.Context) {
	ticker := time.NewTicker(tickInterval)
	defer ticker.Stop()
	v.tracker.lastTick = time.Now()
	for {
		select {
		case <-ctx.Done():
			v.flush(context.WithoutCancel(ctx))
			return
		case now := <-ticker.C:
			v.tick(ctx, now)
		}
	}
}

func (v *VoiceCounter) tick(ctx context.Context, now time.Time) {
	v.tracker.accrue(v.calls.CallSnapshots(), now)
	v.ticks++
	if v.ticks%flushEvery == 0 {
		v.flush(ctx)
	}
}

func (v *VoiceCounter) flush(ctx context.Context) {
	times := v.tracker.drain()
	if len(times) == 0 {
		return
	}
	ctx, cancel := context.WithTimeout(ctx, flushTimeout)
	defer cancel()
	if err := v.store.AddVoice(ctx, times); err != nil {
		log.Printf("[estatísticas] %v", err)
		v.tracker.restore(times)
	}
}
