package admin

import (
	"errors"
	"strings"
	"testing"
)

func TestEntryDetailJSON(t *testing.T) {
	tests := []struct {
		name  string
		entry Entry
		want  string
		err   error
	}{
		{"sem detalhe", Entry{Action: "x.y"}, `{}`, nil},
		{"com detalhe", Entry{Action: "x.y", Detail: map[string]any{"motivo": "spam"}}, `{"motivo":"spam"}`, nil},
		{"sem ação", Entry{}, "", ErrInvalid},
		{"ação longa", Entry{Action: strings.Repeat("a", MaxActionLen+1)}, "", ErrInvalid},
		{"detalhe grande", Entry{Action: "x.y", Detail: map[string]any{"t": strings.Repeat("a", MaxDetailBytes)}}, "", ErrInvalid},
		{"alvo longo", Entry{Action: "x.y", TargetID: strings.Repeat("a", 65)}, "", ErrInvalid},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := entryDetail(tt.entry)
			if !errors.Is(err, tt.err) || string(got) != tt.want {
				t.Fatalf("entryDetail = %s, %v; quer %s, %v", got, err, tt.want, tt.err)
			}
		})
	}
}
