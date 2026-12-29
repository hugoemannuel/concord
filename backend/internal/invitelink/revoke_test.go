package invitelink

import (
	"context"
	"errors"
	"testing"
)

type fakeRevokeStore struct {
	deleted  int64
	name     string
	delErr   error
	clearErr error
}

func (f fakeRevokeStore) DeleteAllLinks(context.Context, string) (int64, error) {
	return f.deleted, f.delErr
}

func (f fakeRevokeStore) ClearName(context.Context, string) (string, error) {
	return f.name, f.clearErr
}

type fakePreviews struct {
	forgotten []string
}

func (f *fakePreviews) ForgetInvitePreviews(serverID string) {
	f.forgotten = append(f.forgotten, serverID)
}

func TestRevokeAllLimpaLinksENomeEPreviews(t *testing.T) {
	ctx := context.Background()
	previews := &fakePreviews{}
	deleted, nameCleared, err := revokeAll(ctx, fakeRevokeStore{deleted: 2, name: "salinha"}, previews, "s1")
	if err != nil || deleted != 2 || !nameCleared {
		t.Fatalf("revokeAll = %d, %v, %v", deleted, nameCleared, err)
	}
	if len(previews.forgotten) != 1 || previews.forgotten[0] != "s1" {
		t.Fatalf("forgotten = %v", previews.forgotten)
	}

	// Sem links e sem nome próprio.
	deleted, nameCleared, err = revokeAll(ctx, fakeRevokeStore{}, nil, "s1")
	if err != nil || deleted != 0 || nameCleared {
		t.Fatalf("vazio = %d, %v, %v", deleted, nameCleared, err)
	}

	// Erros propagados.
	boom := errors.New("falhou")
	if _, _, err := revokeAll(ctx, fakeRevokeStore{delErr: boom}, previews, "s1"); !errors.Is(err, boom) {
		t.Fatalf("delErr = %v", err)
	}
	if _, _, err := revokeAll(ctx, fakeRevokeStore{clearErr: boom}, previews, "s1"); !errors.Is(err, boom) {
		t.Fatalf("clearErr = %v", err)
	}
}
