package admin

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/user"
)

func newTestEditActions(target Target, owners *fakeOwners, rec *fakeRecorder, withVerifier bool) *Actions {
	ao := ActionOwners{
		Emails:          owners,
		Sessions:        owners,
		Suspensions:     owners,
		Founders:        owners,
		Passwords:       owners,
		TypingPhrases:   owners,
		AccountEdits:    owners,
		DisplayNames:    owners,
		ProfileCleaners: owners,
	}
	if withVerifier {
		ao.EmailVerifier = owners
	}
	return NewActions(&fakeAccounts{target: target}, ao, rec, NewTeam([]string{"eu", "colega"}))
}

func TestAlterarUsername(t *testing.T) {
	ctx := context.Background()
	owners, rec := &fakeOwners{changed: true, beforeUsername: "ana_velha"}, &fakeRecorder{}
	res, err := newTestEditActions(Target{}, owners, rec, true).ChangeUsername(ctx, "eu", "colega", "ana_nova", " pedido ")
	if err != nil || !res.Changed {
		t.Fatalf("res = %+v, %v", res, err)
	}
	if len(rec.entries) != 1 {
		t.Fatalf("auditoria = %+v", rec.entries)
	}
	e := rec.entries[0]
	if e.Action != ActionChangeUsername || e.Detail["antes"] != "@ana_velha" || e.Detail["depois"] != "@ana_nova" || e.Detail["motivo"] != "pedido" || e.Detail["alvo_do_time"] != true {
		t.Fatalf("entrada = %+v", e)
	}

	// Sem mudança não grava auditoria; própria conta é permitida (não destrutiva).
	owners2, rec2 := &fakeOwners{changed: false}, &fakeRecorder{}
	res, err = newTestEditActions(Target{}, owners2, rec2, true).ChangeUsername(ctx, "eu", "eu", "eu", "")
	if err != nil || res.Changed || len(rec2.entries) != 0 {
		t.Fatalf("sem mudança: %+v, %v, audit=%v", res, err, rec2.entries)
	}
}

func TestAlterarUsernameTravasEErros(t *testing.T) {
	ctx := context.Background()
	for name, tt := range map[string]struct {
		target   Target
		ownerErr error
		reason   string
		want     error
	}{
		"bot":           {Target{IsBot: true}, nil, "", ErrBot},
		"removida":      {Target{Removed: true}, nil, "", ErrRemoved},
		"motivo longo":  {Target{}, nil, strings.Repeat("a", maxReasonLen+1), ErrInvalid},
		"formato admin": {Target{}, user.ErrInvalidAdminUsername, "", ErrInvalid},
		"reservado":     {Target{}, user.ErrUsernameReserved, "", ErrInvalid},
		"já em uso":     {Target{}, user.ErrUsernameTaken, "", ErrConflict},
		"sumiu":         {Target{}, user.ErrUserNotFound, "", ErrNotFound},
		"banco":         {Target{}, errBanco, "", errBanco},
	} {
		t.Run(name, func(t *testing.T) {
			owners, rec := &fakeOwners{changed: true, err: tt.ownerErr}, &fakeRecorder{}
			_, err := newTestEditActions(tt.target, owners, rec, true).ChangeUsername(ctx, "eu", "ana", "novo", tt.reason)
			if !errors.Is(err, tt.want) {
				t.Fatalf("erro = %v, quer %v", err, tt.want)
			}
			if len(rec.entries) != 0 {
				t.Fatalf("gravou auditoria no erro: %+v", rec.entries)
			}
		})
	}
}

func TestAlterarDisplayName(t *testing.T) {
	ctx := context.Background()
	owners, rec := &fakeOwners{changed: true, beforeName: "Ana"}, &fakeRecorder{}
	res, err := newTestEditActions(Target{}, owners, rec, true).ChangeDisplayName(ctx, "eu", "colega", "Ana Nova", "correção")
	if err != nil || !res.Changed {
		t.Fatalf("res = %+v, %v", res, err)
	}
	e := rec.entries[0]
	if e.Action != ActionChangeDisplayName || e.Detail["antes"] != "Ana" || e.Detail["depois"] != "Ana Nova" || e.Detail["motivo"] != "correção" || e.Detail["alvo_do_time"] != true {
		t.Fatalf("entrada = %+v", e)
	}

	// Sem mudança não audita.
	owners2, rec2 := &fakeOwners{changed: false}, &fakeRecorder{}
	if res, err := newTestEditActions(Target{}, owners2, rec2, true).ChangeDisplayName(ctx, "eu", "eu", "Eu", ""); err != nil || res.Changed || len(rec2.entries) != 0 {
		t.Fatalf("sem mudança: %+v, %v, audit=%v", res, err, rec2.entries)
	}
	// Erro de validação preserva ErrInvalid e mensagem do user.
	owners3, rec3 := &fakeOwners{err: user.ErrNameInvalidChars}, &fakeRecorder{}
	_, err = newTestEditActions(Target{}, owners3, rec3, true).ChangeDisplayName(ctx, "eu", "ana", "\u200b", "")
	if !errors.Is(err, ErrInvalid) || err.Error() != user.ErrNameInvalidChars.Error() {
		t.Fatalf("erro = %v", err)
	}
	// Alvo bot bloqueado.
	if _, err := newTestEditActions(Target{IsBot: true}, &fakeOwners{changed: true}, &fakeRecorder{}, true).ChangeDisplayName(ctx, "eu", "bot", "B", ""); !errors.Is(err, ErrBot) {
		t.Fatalf("bot: %v", err)
	}
}

func TestAlterarEmail(t *testing.T) {
	ctx := context.Background()

	// Troca com verified=false, envio de verificação e encerrar sessões.
	owners, rec := &fakeOwners{changed: true, beforeEmail: "maria@velho.com", sendVerify: true}, &fakeRecorder{}
	res, err := newTestEditActions(Target{}, owners, rec, true).ChangeEmail(ctx, "eu", "ana", "nova@dominio.com", false, true, "suporte")
	if err != nil || !res.Changed {
		t.Fatalf("res = %+v, %v", res, err)
	}
	if len(owners.verifySent) != 1 || owners.verifySent[0].Email != "nova@dominio.com" {
		t.Fatalf("verificação = %+v", owners.verifySent)
	}
	e := rec.entries[0]
	if e.Action != ActionChangeEmail ||
		e.Detail["antes_mascarado"] != "m***@velho.com" ||
		e.Detail["depois_mascarado"] != "n***@dominio.com" ||
		e.Detail["verificado"] != false ||
		e.Detail["sessoes_encerradas"] != true ||
		e.Detail["motivo"] != "suporte" {
		t.Fatalf("entrada = %+v", e)
	}

	// Falha no mailer só loga e não desfaz a troca.
	owners2, rec2 := &fakeOwners{changed: true, sendVerify: true, verifyErr: errBanco}, &fakeRecorder{}
	if res, err := newTestEditActions(Target{}, owners2, rec2, true).ChangeEmail(ctx, "eu", "ana", "nova@dominio.com", false, false, ""); err != nil || !res.Changed || len(rec2.entries) != 1 {
		t.Fatalf("falha mailer: %+v, %v", res, err)
	}

	// Sem mailer configurado (verifier nil) funciona normalmente.
	owners3, rec3 := &fakeOwners{changed: true, sendVerify: true}, &fakeRecorder{}
	if res, err := newTestEditActions(Target{}, owners3, rec3, false).ChangeEmail(ctx, "eu", "ana", "nova@dominio.com", false, false, ""); err != nil || !res.Changed {
		t.Fatalf("sem verifier: %+v, %v", res, err)
	}

	// Nada mudou e sem encerrar sessões -> changed=false, sem auditoria.
	owners4, rec4 := &fakeOwners{changed: false}, &fakeRecorder{}
	if res, err := newTestEditActions(Target{}, owners4, rec4, true).ChangeEmail(ctx, "eu", "ana", "maria@antigo.com", true, false, ""); err != nil || res.Changed || len(rec4.entries) != 0 {
		t.Fatalf("nada mudou: %+v, %v, audit=%v", res, err, rec4.entries)
	}

	// Email igual mas pediu encerrar sessões -> revoga sessões e changed=true.
	owners5, rec5 := &fakeOwners{changed: false}, &fakeRecorder{}
	if res, err := newTestEditActions(Target{}, owners5, rec5, true).ChangeEmail(ctx, "eu", "ana", "maria@antigo.com", true, true, ""); err != nil || !res.Changed || len(rec5.entries) != 1 {
		t.Fatalf("só encerrar sessões: %+v, %v", res, err)
	}
	if rec5.entries[0].Detail["sessoes_encerradas"] != true || rec5.entries[0].Detail["verificado"] != true {
		t.Fatalf("detalhe = %+v", rec5.entries[0].Detail)
	}
}

func TestAlterarEmailTravasEErros(t *testing.T) {
	ctx := context.Background()
	for name, tt := range map[string]struct {
		target     Target
		targetID   string
		ownerErr   error
		sessionErr error
		endSess    bool
		want       error
	}{
		"própria conta":   {Target{}, "eu", nil, nil, false, ErrSelf},
		"conta do time":   {Target{}, "colega", nil, nil, false, ErrTeamEmailTarget},
		"bot":             {Target{IsBot: true}, "bot", nil, nil, false, ErrBot},
		"removida":        {Target{Removed: true}, "ana", nil, nil, false, ErrRemoved},
		"e-mail inválido": {Target{}, "ana", user.ErrInvalidEmail, nil, false, ErrInvalid},
		"e-mail em uso":   {Target{}, "ana", user.ErrEmailTaken, nil, false, ErrConflict},
		"erro ao revogar": {Target{}, "ana", nil, errBanco, true, errBanco},
	} {
		t.Run(name, func(t *testing.T) {
			owners, rec := &fakeOwners{changed: true, err: tt.ownerErr, sessionErr: tt.sessionErr}, &fakeRecorder{}
			_, err := newTestEditActions(tt.target, owners, rec, true).ChangeEmail(ctx, "eu", tt.targetID, "x@y.com", true, tt.endSess, "")
			if !errors.Is(err, tt.want) {
				t.Fatalf("erro = %v, quer %v", err, tt.want)
			}
			if len(rec.entries) != 0 {
				t.Fatalf("gravou auditoria no erro: %+v", rec.entries)
			}
		})
	}
}

func TestLimparPerfil(t *testing.T) {
	ctx := context.Background()
	owners, rec := &fakeOwners{changed: true}, &fakeRecorder{}
	items := []string{"avatar", "banner", "bio", "nota", "digitando"}
	res, err := newTestEditActions(Target{}, owners, rec, true).CleanProfile(ctx, "eu", "colega", items, "conteúdo impróprio")
	if err != nil || !res.Changed {
		t.Fatalf("res = %+v, %v", res, err)
	}
	wantCleanup := user.Cleanup{Avatar: true, Banner: true, Bio: true, StatusText: true}
	if owners.cleaned != wantCleanup {
		t.Fatalf("cleanup = %+v, quer %+v", owners.cleaned, wantCleanup)
	}
	if len(rec.entries) != 1 {
		t.Fatalf("auditoria = %+v", rec.entries)
	}
	e := rec.entries[0]
	if e.Action != ActionCleanProfile || !reflect.DeepEqual(e.Detail["itens"], items) || e.Detail["motivo"] != "conteúdo impróprio" || e.Detail["alvo_do_time"] != true {
		t.Fatalf("entrada = %+v", e)
	}

	// Apenas "digitando" sem frase salva -> changed=false e não chama ProfileCleaners.
	f := false
	owners2, rec2 := &fakeOwners{typingChanged: &f}, &fakeRecorder{}
	res, err = newTestEditActions(Target{}, owners2, rec2, true).CleanProfile(ctx, "eu", "ana", []string{"digitando"}, "")
	if err != nil || res.Changed || len(rec2.entries) != 0 {
		t.Fatalf("só digitando vazio: %+v, %v, audit=%v", res, err, rec2.entries)
	}
	if len(owners2.calls) != 1 || owners2.calls[0] != "digitando" {
		t.Fatalf("calls = %v", owners2.calls)
	}
}

func TestLimparPerfilValidacaoTravasEErros(t *testing.T) {
	ctx := context.Background()
	for name, tt := range map[string]struct {
		target    Target
		targetID  string
		items     []string
		ownerErr  error
		typingErr error
		want      error
	}{
		"lista vazia":    {Target{}, "ana", nil, nil, nil, ErrInvalid},
		"item inválido":  {Target{}, "ana", []string{"avatar", "cor"}, nil, nil, ErrInvalid},
		"item repetido":  {Target{}, "ana", []string{"bio", "bio"}, nil, nil, ErrInvalid},
		"própria conta":  {Target{}, "eu", []string{"bio"}, nil, nil, ErrSelf},
		"bot":            {Target{IsBot: true}, "bot", []string{"bio"}, nil, nil, ErrBot},
		"erro perfil":    {Target{}, "ana", []string{"bio"}, user.ErrUserNotFound, nil, ErrNotFound},
		"erro digitando": {Target{}, "ana", []string{"digitando"}, nil, errBanco, errBanco},
	} {
		t.Run(name, func(t *testing.T) {
			owners, rec := &fakeOwners{changed: true, err: tt.ownerErr, typingErr: tt.typingErr}, &fakeRecorder{}
			_, err := newTestEditActions(tt.target, owners, rec, true).CleanProfile(ctx, "eu", tt.targetID, tt.items, "")
			if !errors.Is(err, tt.want) {
				t.Fatalf("erro = %v, quer %v", err, tt.want)
			}
			if len(rec.entries) != 0 {
				t.Fatalf("gravou auditoria no erro: %+v", rec.entries)
			}
		})
	}
}

func TestMaskEmail(t *testing.T) {
	tests := map[string]string{
		"maria@dominio.com": "m***@dominio.com",
		"a@x.com":           "a***@x.com",
		"é@x.com":           "é***@x.com",
		"":                  "***",
		"@sem-local.com":    "***",
		"invalido":          "***",
	}
	for in, want := range tests {
		if got := maskEmail(in); got != want {
			t.Errorf("maskEmail(%q) = %q, quer %q", in, got, want)
		}
	}
}
