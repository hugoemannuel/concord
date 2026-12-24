package report

import (
	"errors"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"
)

func TestRepositoryHelpers(t *testing.T) {
	if !isUniqueViolation(&pgconn.PgError{Code: uniqueViolation}) {
		t.Fatal("esperava true para código 23505")
	}
	if isUniqueViolation(errors.New("outro erro")) {
		t.Fatal("esperava false para erro comum")
	}

	if got := clampLimit(0); got != defaultListLimit {
		t.Fatalf("clampLimit(0) = %d, quer %d", got, defaultListLimit)
	}
	if got := clampLimit(500); got != maxListLimit {
		t.Fatalf("clampLimit(500) = %d, quer %d", got, maxListLimit)
	}
	if got := clampLimit(25); got != 25 {
		t.Fatalf("clampLimit(25) = %d, quer 25", got)
	}

	q, args := buildQueueQuery("r.destination = 'server' AND r.server_id = $1", []any{"s1"}, ListFilter{
		Status:     StatusResolved,
		TargetType: TargetMessage,
		Limit:      10,
	})
	if !strings.Contains(q, "r.status = $2") || !strings.Contains(q, "r.target_type = $3") || !strings.Contains(q, "LIMIT $4") {
		t.Fatalf("query inesperada: %s", q)
	}
	if len(args) != 4 || args[3] != 10 {
		t.Fatalf("args inesperados: %+v", args)
	}

	// Aberta e aguardando resposta não usam argumento: os números seguintes não pulam.
	for _, st := range []Status{StatusOpen, StatusWaiting} {
		q, args = buildQueueQuery("r.destination = 'salinha'", nil, ListFilter{Status: st, TargetType: TargetMessage, Limit: 10})
		if !strings.Contains(q, "r.target_type = $1") || !strings.Contains(q, "LIMIT $2") || len(args) != 2 {
			t.Fatalf("query de %s inesperada: %s %+v", st, q, args)
		}
	}
}
