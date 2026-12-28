package apptrace

import (
	"strings"
	"testing"
)

func TestNormalizeSQL(t *testing.T) {
	cases := []struct {
		name string
		in   string
		want string
	}{
		{
			name: "remove comentarios e normaliza espacos",
			in:   "SELECT * -- busca tudo\nFROM /* tabela */ messages   WHERE channel_id = $1",
			want: "SELECT * FROM messages WHERE channel_id = $1",
		},
		{
			name: "troca literais e numeros preservando placeholders",
			in:   "SELECT id FROM users WHERE email = 'ana@x.com' AND note = 'd''agua' AND age > 18 AND id = $2",
			want: "SELECT id FROM users WHERE email = ? AND note = ? AND age > ? AND id = $2",
		},
		{
			name: "preserva digitos em nomes de tabela",
			in:   "SELECT * FROM oauth2_tokens WHERE status = 200",
			want: "SELECT * FROM oauth2_tokens WHERE status = ?",
		},
		{
			name: "string sem fechamento nao entra em loop",
			in:   "SELECT 'abc",
			want: "SELECT ?",
		},
		{
			name: "comentario de bloco sem fechamento nao entra em loop",
			in:   "SELECT 1 /* sem fim",
			want: "SELECT ?",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := NormalizeSQL(tc.in); got != tc.want {
				t.Fatalf("NormalizeSQL() = %q, want %q", got, tc.want)
			}
		})
	}
}

func TestNormalizeSQLTruncates(t *testing.T) {
	long := "SELECT " + strings.Repeat("a, ", 300) + "b FROM messages"
	got := NormalizeSQL(long)
	if len(got) != maxSQLLen {
		t.Fatalf("len = %d, want %d", len(got), maxSQLLen)
	}
}

func TestSummarizeSQL(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"", "SQL"},
		{"SELECT id, body FROM \"messages\"; WHERE id = $1", "SELECT FROM messages"},
		{"SELECT 1", "SELECT FROM"},
		{"INSERT INTO users (id) VALUES ($1)", "INSERT INTO users"},
		{"INSERT INTO", "INSERT INTO"},
		{"UPDATE channels SET name = $1 WHERE id = $2", "UPDATE channels"},
		{"UPDATE ONLY channels SET name = $1", "UPDATE channels"},
		{"UPDATE", "UPDATE"},
		{"DELETE FROM reactions WHERE id = $1", "DELETE FROM reactions"},
		{"WITH cte AS (SELECT 1) SELECT * FROM cte", "WITH · SELECT FROM cte"},
		{"WITH cte AS (x)", "WITH"},
		{"BEGIN", "BEGIN"},
	}
	for _, tc := range cases {
		if got := SummarizeSQL(tc.in); got != tc.want {
			t.Fatalf("SummarizeSQL(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}
