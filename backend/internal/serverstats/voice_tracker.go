package serverstats

import (
	"slices"
	"time"

	"gin-quickstart/backend/internal/call"
)

// De quanto em quanto tempo o contador olha as chamadas (o mesmo do nível do
// servidor e dos badges).
const tickInterval = 10 * time.Second

// voiceSlot é uma pessoa num canal de voz durante uma hora de um dia.
type voiceSlot struct {
	channelID, userID string
	day               time.Time
	hour              int
}

type voiceTime struct {
	voiceSlot
	seconds int
}

// voiceTracker soma em memória o tempo de cada pessoa em cada canal de voz.
// Não sabe de banco: o contador drena e grava. As fotos vêm do call.AFK: quem
// está há 10 min sem falar vem em Away e não conta.
type voiceTracker struct {
	lastTick time.Time
	pending  map[voiceSlot]time.Duration
}

func newVoiceTracker(start time.Time) *voiceTracker {
	return &voiceTracker{lastTick: start, pending: make(map[voiceSlot]time.Duration)}
}

func (t *voiceTracker) accrue(snaps []call.CallSnapshot, now time.Time) {
	elapsed := now.Sub(t.lastTick)
	t.lastTick = now
	// Servidor travado ou suspenso: não dá de uma vez o tempo que ninguém viu.
	if elapsed > 2*tickInterval || elapsed < 0 {
		elapsed = tickInterval
	}
	day, hour := dayOf(now), now.In(zone).Hour()
	for _, s := range snaps {
		if s.ServerID == nil || s.ChannelID == nil {
			continue
		}
		for _, userID := range s.Participants {
			if !slices.Contains(s.Away, userID) {
				t.pending[voiceSlot{*s.ChannelID, userID, day, hour}] += elapsed
			}
		}
	}
}

// drain devolve o que foi somado, em segundos, e zera.
func (t *voiceTracker) drain() []voiceTime {
	out := make([]voiceTime, 0, len(t.pending))
	for slot, d := range t.pending {
		if seconds := int(d.Round(time.Second) / time.Second); seconds > 0 {
			out = append(out, voiceTime{slot, seconds})
		}
	}
	clear(t.pending)
	return out
}

// restore devolve o que não conseguiu ser gravado, para ir na próxima vez.
func (t *voiceTracker) restore(times []voiceTime) {
	for _, v := range times {
		t.pending[v.voiceSlot] += time.Duration(v.seconds) * time.Second
	}
}
