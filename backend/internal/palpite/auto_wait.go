package palpite

import (
	"context"
	"errors"
	"fmt"
	"time"
)

// RateLimitedError: o Resolver pediu para esperar RetryAfter (limite de
// taxa da Riot). Err é o erro original (errors.Is continua valendo).
type RateLimitedError struct {
	RetryAfter time.Duration
	Err        error
}

func (e *RateLimitedError) Error() string {
	return fmt.Sprintf("limite de taxa (espere %s): %v", e.RetryAfter.Round(time.Second), e.Err)
}

func (e *RateLimitedError) Unwrap() error { return e.Err }

// retryAfterOf: quanto o Resolver pediu para esperar (0 se não é limite de
// taxa).
func retryAfterOf(err error) time.Duration {
	var rl *RateLimitedError
	if errors.As(err, &rl) && rl.RetryAfter > 0 {
		return rl.RetryAfter
	}
	return 0
}

// riotDue: já passou every desde a última conferência e a espera pelo
// limite de taxa.
func riotDue(p Palpite, now time.Time, every time.Duration) bool {
	if p.RiotChecked != nil && now.Before(p.RiotChecked.Add(every)) {
		return false
	}
	return p.RiotWaitUntil == nil || !now.Before(*p.RiotWaitUntil)
}

// waitIfLimited: limite de taxa com Retry-After grava a espera (o tick não
// consulta a Riot por esse palpite até lá) e devolve err como veio.
func (s *Service) waitIfLimited(ctx context.Context, p Palpite, now time.Time, err error) error {
	d := retryAfterOf(err)
	if d == 0 {
		return err
	}
	if werr := s.store.WaitRiot(ctx, p.ID, now.Add(d), d); werr != nil {
		return errors.Join(err, werr)
	}
	return err
}
