package report

import (
	"errors"
	"strings"
	"testing"
)

func TestValidateCreate(t *testing.T) {
	msgID := "11111111-1111-1111-1111-111111111111"
	userID := "22222222-2222-2222-2222-222222222222"

	t.Run("mensagem válida", func(t *testing.T) {
		in := CreateInput{
			TargetType:  TargetMessage,
			Destination: DestServer,
			Category:    "harassment",
			MessageID:   &msgID,
			Details:     "  xingamentos repetidos  ",
		}
		if err := in.Validate(); err != nil {
			t.Fatalf("esperava válido, veio %v", err)
		}
		if in.Details != "xingamentos repetidos" {
			t.Fatalf("esperava detalhes aparados, veio %q", in.Details)
		}
	})

	t.Run("perfil válido", func(t *testing.T) {
		in := CreateInput{
			TargetType:     TargetProfile,
			Destination:    DestSalinha,
			Category:       "explicit_avatar",
			ReportedUserID: &userID,
		}
		if err := in.Validate(); err != nil {
			t.Fatalf("esperava válido, veio %v", err)
		}
	})

	t.Run("servidor aceita motivos de conduta e de aparência", func(t *testing.T) {
		for _, category := range []string{"harassment", "illegal_danger", "server_icon", "server_banner", "server_name"} {
			in := CreateInput{TargetType: TargetServer, Destination: DestSalinha, Category: category, ServerID: &userID}
			if err := in.Validate(); err != nil {
				t.Errorf("%s: %v", category, err)
			}
		}
	})

	cases := []struct {
		name string
		in   CreateInput
		want error
	}{
		{
			name: "alvo desconhecido",
			in:   CreateInput{TargetType: "canal", Destination: DestSalinha, Category: "other", Details: "x"},
			want: ErrInvalidInput,
		},
		{
			name: "servidor sem server_id",
			in:   CreateInput{TargetType: TargetServer, Destination: DestSalinha, Category: "harassment"},
			want: ErrInvalidInput,
		},
		{
			name: "servidor com motivo de perfil",
			in:   CreateInput{TargetType: TargetServer, Destination: DestSalinha, Category: "explicit_avatar", ServerID: &userID},
			want: ErrInvalidInput,
		},
		{
			name: "servidor não vai para a administração dele",
			in:   CreateInput{TargetType: TargetServer, Destination: DestServer, Category: "harassment", ServerID: &userID},
			want: ErrInvalidDestination,
		},
		{
			name: "servidor: other exige detalhes",
			in:   CreateInput{TargetType: TargetServer, Destination: DestSalinha, Category: "other", ServerID: &userID},
			want: ErrInvalidInput,
		},
		{
			name: "mensagem com motivo de servidor",
			in:   CreateInput{TargetType: TargetMessage, Destination: DestSalinha, Category: "server_name", MessageID: &msgID},
			want: ErrInvalidInput,
		},
		{
			name: "destino inválido",
			in:   CreateInput{TargetType: TargetMessage, Destination: "mods", Category: "harassment", MessageID: &msgID},
			want: ErrInvalidDestination,
		},
		{
			name: "categoria incompatível com mensagem",
			in:   CreateInput{TargetType: TargetMessage, Destination: DestSalinha, Category: "explicit_avatar", MessageID: &msgID},
			want: ErrInvalidInput,
		},
		{
			name: "categoria incompatível com perfil",
			in:   CreateInput{TargetType: TargetProfile, Destination: DestSalinha, Category: "harassment", ReportedUserID: &userID},
			want: ErrInvalidInput,
		},
		{
			name: "other exige detalhes",
			in:   CreateInput{TargetType: TargetMessage, Destination: DestSalinha, Category: "other", MessageID: &msgID, Details: "   "},
			want: ErrInvalidInput,
		},
		{
			name: "detalhes acima de 500 caracteres",
			in:   CreateInput{TargetType: TargetProfile, Destination: DestSalinha, Category: "suspicious_links", ReportedUserID: &userID, Details: strings.Repeat("a", 501)},
			want: ErrInvalidInput,
		},
		{
			name: "mensagem sem message_id",
			in:   CreateInput{TargetType: TargetMessage, Destination: DestSalinha, Category: "harassment"},
			want: ErrInvalidInput,
		},
		{
			name: "perfil sem reported_user_id",
			in:   CreateInput{TargetType: TargetProfile, Destination: DestSalinha, Category: "explicit_avatar"},
			want: ErrInvalidInput,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.in.Validate()
			if !errors.Is(err, tc.want) {
				t.Fatalf("Validate() = %v, quer %v", err, tc.want)
			}
		})
	}
}

func TestValidateResolve(t *testing.T) {
	ok := ResolveInput{Action: StatusResolved, Note: "  resolvido  "}
	if err := ok.Validate(); err != nil || ok.Note != "resolvido" {
		t.Fatalf("esperava válido e aparado, veio %+v, %v", ok, err)
	}
	if err := (&ResolveInput{Action: StatusDismissed}).Validate(); err != nil {
		t.Fatalf("dismissed deveria ser válido: %v", err)
	}
	if err := (&ResolveInput{Action: StatusOpen}).Validate(); !errors.Is(err, ErrInvalidInput) {
		t.Fatalf("open não pode resolver: %v", err)
	}
	if err := (&ResolveInput{Action: StatusResolved, Note: strings.Repeat("x", 501)}).Validate(); !errors.Is(err, ErrInvalidInput) {
		t.Fatalf("nota acima de 500 chars: %v", err)
	}
}
