package guest

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/permission"
)

func issueFor(userID, channelID string, w *world) IssueInput {
	return IssueInput{ServerID: "srv", ChannelID: channelID, UserID: userID, IssuedBy: "ana", ExpiresAt: w.now.Add(3 * time.Hour)}
}

func TestIssuePassGivesTheCallToAnOutsider(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	id, err := w.svc.IssuePass(ctx, issueFor("bia", "sala", w))
	if err != nil || id == "" {
		t.Fatalf("id = %q, err = %v", id, err)
	}
	if !w.svc.HasGuestPass("srv", "bia") {
		t.Fatal("bia tinha que virar visitante do servidor")
	}
	perms, ok := w.svc.GuestChannelPerms(ctx, "sala", "bia")
	if !ok || perms&permission.Speak == 0 || perms&permission.Stream == 0 {
		t.Fatalf("perms = %b, ok = %v: na partida a pessoa fala e transmite", perms, ok)
	}
	if sent := w.notify.sent["bia"]; len(sent) == 0 || !strings.Contains(sent[len(sent)-1], `"guest:pass"`) {
		t.Fatalf("os apps dela recebem a visita: %v", sent)
	}
}

func TestIssuePassSkipsMembersAndRefusesBanned(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	if id, err := w.svc.IssuePass(ctx, issueFor("ana", "sala", w)); err != nil || id != "" {
		t.Fatalf("membro: id = %q, err = %v (não precisa de acesso)", id, err)
	}
	if _, err := w.svc.IssuePass(ctx, issueFor("banido", "sala", w)); !errors.Is(err, ErrNotFound) {
		t.Fatalf("banido: err = %v, want ErrNotFound", err)
	}
	if _, err := w.svc.IssuePass(ctx, issueFor("bia", "geral", w)); !errors.Is(err, ErrNotVoiceChannel) {
		t.Fatalf("canal de texto: err = %v", err)
	}
}

func TestEndPassByIDEndsTheVisit(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	id, err := w.svc.IssuePass(ctx, issueFor("bia", "sala", w))
	if err != nil {
		t.Fatal(err)
	}
	w.svc.EndPassByID(ctx, id, EndRevoked)
	if w.svc.HasGuestPass("srv", "bia") {
		t.Fatal("o acesso tinha que acabar")
	}
	sent := w.notify.sent["bia"]
	if !strings.Contains(sent[len(sent)-1], `"guest:ended"`) {
		t.Fatalf("os apps dela recebem o fim: %v", sent)
	}
	w.svc.EndPassByID(ctx, "nao-existe", EndRevoked) // não quebra
}
