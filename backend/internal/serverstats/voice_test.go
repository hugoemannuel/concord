package serverstats

import (
	"context"
	"errors"
	"reflect"
	"slices"
	"strings"
	"testing"
	"testing/synctest"
	"time"

	"gin-quickstart/backend/internal/call"
)

func ptr[T any](v T) *T { return &v }

func voiceCall(channelID string, people ...string) call.CallSnapshot {
	return call.CallSnapshot{ServerID: ptr("s1"), ChannelID: &channelID, Participants: people}
}

func byPerson(times []voiceTime) []voiceTime {
	slices.SortFunc(times, func(a, b voiceTime) int {
		if c := strings.Compare(a.userID, b.userID); c != 0 {
			return c
		}
		return a.hour - b.hour
	})
	return times
}

func TestTrackerSomaPorCanalESemQuemEstaParado(t *testing.T) {
	start := at("2026-12-21T20:00:00-03:00")
	tr := newVoiceTracker(start)
	snap := voiceCall("sala", "ana", "bia", "caio")
	snap.Away = []string{"caio"}
	dm := call.CallSnapshot{Participants: []string{"duda", "eli"}}
	for i := 1; i <= 6; i++ {
		tr.accrue([]call.CallSnapshot{snap, dm}, start.Add(time.Duration(i)*tickInterval))
	}

	day := date("2026-12-21")
	want := []voiceTime{{voiceSlot{"sala", "ana", day, 20}, 60}, {voiceSlot{"sala", "bia", day, 20}, 60}}
	if got := byPerson(tr.drain()); !reflect.DeepEqual(got, want) {
		t.Errorf("drain = %+v, quer %+v", got, want)
	}
	if got := tr.drain(); len(got) != 0 {
		t.Errorf("segundo drain = %+v, quer vazio", got)
	}
}

func TestTrackerSeparaNaViradaDoDia(t *testing.T) {
	start := at("2026-12-21T23:59:50-03:00")
	tr := newVoiceTracker(start)
	snaps := []call.CallSnapshot{voiceCall("sala", "ana")}
	tr.accrue(snaps, start.Add(9*time.Second))
	tr.accrue(snaps, start.Add(19*time.Second))

	want := []voiceTime{
		{voiceSlot{"sala", "ana", date("2026-12-22"), 0}, 10},
		{voiceSlot{"sala", "ana", date("2026-12-21"), 23}, 9},
	}
	if got := byPerson(tr.drain()); !reflect.DeepEqual(got, want) {
		t.Errorf("drain = %+v, quer %+v", got, want)
	}
}

func TestTrackerNaoDaDeUmaVezOTempoQueNinguemViu(t *testing.T) {
	start := at("2026-12-21T20:00:00-03:00")
	tr := newVoiceTracker(start)
	tr.accrue([]call.CallSnapshot{voiceCall("sala", "ana")}, start.Add(3*time.Hour))
	if got := tr.drain(); len(got) != 1 || got[0].seconds != 10 {
		t.Errorf("drain = %+v, quer 10 s", got)
	}
}

type fakeCalls []call.CallSnapshot

func (f fakeCalls) CallSnapshots() []call.CallSnapshot { return f }

type fakeVoiceStore struct {
	fail  bool
	added []voiceTime
	calls int
}

func (f *fakeVoiceStore) AddVoice(_ context.Context, times []voiceTime) error {
	f.calls++
	if f.fail {
		return errors.New("banco fora")
	}
	f.added = append(f.added, times...)
	return nil
}

func (f *fakeVoiceStore) seconds() (total int) {
	for _, v := range f.added {
		total += v.seconds
	}
	return total
}

func TestContadorGravaACadaMinutoENaoPerdeOQueFalhou(t *testing.T) {
	start := at("2026-12-21T20:00:00-03:00")
	store := &fakeVoiceStore{fail: true}
	c := NewVoiceCounter(fakeCalls{voiceCall("sala", "ana")}, store)
	c.tracker = newVoiceTracker(start)
	for i := 1; i <= 2*flushEvery; i++ {
		if i > flushEvery {
			store.fail = false
		}
		c.tick(context.Background(), start.Add(time.Duration(i)*tickInterval))
	}
	if store.calls != 2 || store.seconds() != 120 {
		t.Errorf("gravações = %d com %d s, quer 2 com 120 s", store.calls, store.seconds())
	}
}

func TestContadorGravaOQueSobrouAoDesligar(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		store := &fakeVoiceStore{}
		ctx, cancel := context.WithCancel(context.Background())
		done := make(chan struct{})
		go func() {
			defer close(done)
			NewVoiceCounter(fakeCalls{voiceCall("sala", "ana")}, store).Run(ctx)
		}()
		time.Sleep(25 * time.Second)
		cancel()
		<-done
		if store.calls != 1 || store.seconds() != 20 {
			t.Errorf("gravações = %d com %d s, quer 1 com 20 s", store.calls, store.seconds())
		}
	})
}
