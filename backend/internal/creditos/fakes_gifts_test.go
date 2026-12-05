package creditos

import "context"

// withPeer: o lançamento com a contraparte como o extrato a mostra (sem
// peers[id], a conta "saiu": Peer nil). Com f.mu tomado.
func (f *fakeStore) withPeer(e Entry) Entry {
	if p, ok := f.peers[e.CounterpartID]; ok {
		e.Peer = &p
	}
	return e
}

// receivedGift: as mesmas regras do SQL (presente ou transferência
// recebida, valor positivo).
func receivedGift(e Entry) bool {
	return (e.Kind == KindGift || e.Kind == KindTransferIn) && e.AmountCents > 0
}

func (f *fakeStore) UnseenGifts(_ context.Context, userID string, limit int) ([]Entry, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []Entry
	for i := len(f.entries) - 1; i >= 0 && len(out) < limit; i-- {
		e := f.entries[i]
		if e.UserID == userID && receivedGift(e) && !f.seen[e.ID] {
			out = append(out, f.withPeer(e))
		}
	}
	return out, nil
}

func (f *fakeStore) MarkGiftsSeen(_ context.Context, userID string, ids []int64) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	want := map[int64]bool{}
	for _, id := range ids {
		want[id] = true
	}
	for _, e := range f.entries {
		if want[e.ID] && e.UserID == userID && receivedGift(e) {
			f.seen[e.ID] = true
		}
	}
	return nil
}

func (f *fakeStore) EntryByID(_ context.Context, userID string, id int64) (Entry, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, e := range f.entries {
		if e.ID == id && e.UserID == userID {
			return f.withPeer(e), nil
		}
	}
	return Entry{}, ErrNotFound
}
