package auth

import (
	"context"
	"log"
	"time"
)

// Job diário de lembrete de confirmação de e-mail: dispara uma vez por dia a
// partir das 10h de Brasília para contas criadas entre 24h e 7 dias atrás que
// ainda não confirmaram o e-mail. A tabela email_verification_reminders garante
// que cada usuário receba o lembrete no máximo uma vez.
const (
	reminderHour           = 10
	reminderTickEvery      = 5 * time.Minute
	reminderMinAge         = 24 * time.Hour
	reminderMaxAge         = 7 * 24 * time.Hour
	reminderBatchSize      = 200
	reminderSendTimeout    = 45 * time.Second
	reminderReleaseTimeout = 5 * time.Second
	reminderSendDelay      = 200 * time.Millisecond
)

type reminderStore interface {
	ListUnverifiedForReminder(ctx context.Context, createdFrom, createdTo time.Time, limit int) ([]ReminderCandidate, error)
	ClaimVerificationReminder(ctx context.Context, userID string, sentAt time.Time) (bool, error)
	ReleaseVerificationReminder(ctx context.Context, userID string) error
}

type reminderSender interface {
	SendVerificationReminder(ctx context.Context, userID, email, name string) error
}

// EmailReminderJob executa o envio diário de lembretes de confirmação.
type EmailReminderJob struct {
	store       reminderStore
	sender      reminderSender
	zone        *time.Location
	now         func() time.Time
	hour        int
	every       time.Duration
	minAge      time.Duration
	maxAge      time.Duration
	batchSize   int
	sendTimeout time.Duration
	sendDelay   time.Duration

	// doneDay evita consultar o banco repetidamente no mesmo dia após concluir a rodada.
	doneDay time.Time
}

func NewEmailReminderJob(store reminderStore, sender reminderSender) *EmailReminderJob {
	return &EmailReminderJob{
		store:       store,
		sender:      sender,
		zone:        loadBrasiliaZone(),
		now:         time.Now,
		hour:        reminderHour,
		every:       reminderTickEvery,
		minAge:      reminderMinAge,
		maxAge:      reminderMaxAge,
		batchSize:   reminderBatchSize,
		sendTimeout: reminderSendTimeout,
		sendDelay:   reminderSendDelay,
	}
}

func loadBrasiliaZone() *time.Location {
	if loc, err := time.LoadLocation("America/Sao_Paulo"); err == nil {
		return loc
	}
	return time.FixedZone("BRT", -3*60*60)
}

// Run executa a verificação na inicialização e depois a cada intervalo, até ctx encerrar.
func (j *EmailReminderJob) Run(ctx context.Context) {
	ticker := time.NewTicker(j.every)
	defer ticker.Stop()
	for {
		if err := j.Tick(ctx); err != nil && ctx.Err() == nil {
			log.Printf("[auth] lembrete de confirmação de e-mail: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// Tick verifica se já passou do horário diário e processa os usuários elegíveis.
func (j *EmailReminderJob) Tick(ctx context.Context) error {
	now := j.now().In(j.zone)
	if now.Hour() < j.hour {
		return nil
	}
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, j.zone)
	if j.doneDay.Equal(today) {
		return nil
	}
	sent, failed, err := j.processAll(ctx, now)
	if err != nil {
		return err
	}
	j.doneDay = today
	if sent > 0 || failed > 0 {
		log.Printf("[auth] lembrete de confirmação: %d enviado(s), %d falha(s)", sent, failed)
	}
	return nil
}

func (j *EmailReminderJob) processAll(ctx context.Context, now time.Time) (int, int, error) {
	createdFrom := now.Add(-j.maxAge)
	createdTo := now.Add(-j.minAge)
	var (
		sent      int
		failedIDs []string
	)
	for {
		batch, err := j.store.ListUnverifiedForReminder(ctx, createdFrom, createdTo, j.batchSize)
		if err != nil {
			j.releaseAll(ctx, failedIDs)
			return sent, len(failedIDs), err
		}
		if len(batch) == 0 {
			break
		}
		batchSent, batchFailed, err := j.processBatch(ctx, now, batch)
		sent += batchSent
		failedIDs = append(failedIDs, batchFailed...)
		if err != nil {
			j.releaseAll(ctx, failedIDs)
			return sent, len(failedIDs), err
		}
		if len(batch) < j.batchSize {
			break
		}
	}
	j.releaseAll(ctx, failedIDs)
	return sent, len(failedIDs), nil
}

func (j *EmailReminderJob) processBatch(ctx context.Context, now time.Time, batch []ReminderCandidate) (int, []string, error) {
	var (
		sent      int
		failedIDs []string
	)
	for _, c := range batch {
		if ctx.Err() != nil {
			return sent, failedIDs, ctx.Err()
		}
		ok, shouldRelease, err := j.sendOne(ctx, now, c)
		if shouldRelease {
			failedIDs = append(failedIDs, c.UserID)
		}
		if err != nil {
			if ctx.Err() != nil {
				return sent, failedIDs, ctx.Err()
			}
			log.Printf("[auth] lembrete de confirmação para %s: %v", c.UserID, err)
			continue
		}
		if ok {
			sent++
			if err := j.waitDelay(ctx); err != nil {
				return sent, failedIDs, err
			}
		}
	}
	return sent, failedIDs, nil
}

func (j *EmailReminderJob) sendOne(ctx context.Context, now time.Time, c ReminderCandidate) (sent, shouldRelease bool, err error) {
	claimed, err := j.store.ClaimVerificationReminder(ctx, c.UserID, now)
	if err != nil || !claimed {
		return false, false, err
	}
	sendCtx, cancel := context.WithTimeout(ctx, j.sendTimeout)
	defer cancel()
	if err := j.sender.SendVerificationReminder(sendCtx, c.UserID, c.Email, c.DisplayName); err != nil {
		return false, true, err
	}
	return true, false, nil
}

func (j *EmailReminderJob) releaseAll(ctx context.Context, userIDs []string) {
	for _, id := range userIDs {
		rctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), reminderReleaseTimeout)
		if err := j.store.ReleaseVerificationReminder(rctx, id); err != nil {
			log.Printf("[auth] liberar lembrete de %s: %v", id, err)
		}
		cancel()
	}
}

func (j *EmailReminderJob) waitDelay(ctx context.Context) error {
	if j.sendDelay <= 0 {
		return nil
	}
	t := time.NewTimer(j.sendDelay)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-t.C:
		return nil
	}
}
