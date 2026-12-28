package music

// Preparar a próxima faixa da fila: baixar, medir o volume e avisar quando não deu.
// Extraído do player.go.

import (
	"context"
	"io"
	"log"
)

// ensurePreparingLocked baixa e prepara o primeiro da fila, se ninguém está.
func (p *Player) ensurePreparingLocked() {
	head := p.queue.Head()
	if head == nil || p.nextTag != "" {
		return
	}
	if _, busy := p.preparing[head.ID]; busy {
		return
	}
	ctx, cancel := context.WithTimeout(p.ctx, downloadTimeout)
	p.preparing[head.ID] = cancel
	go func(it *Item) {
		path, err := p.deps.Source.DownloadAudio(ctx, it.Track.VideoID, p.deps.CacheDir)
		var r io.ReadCloser
		if err == nil {
			r, err = p.deps.Prepare(p.ctx, path, it.ResumeAt)
		}
		cancel()
		p.onPrepared(it, path, r, err)
	}(head)
}

func (p *Player) onPrepared(it *Item, path string, r io.ReadCloser, err error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	delete(p.preparing, it.ID)
	if p.closed {
		closeQuiet(r)
		return
	}
	head := p.queue.Head()
	if head == nil || head.ID != it.ID {
		// Saiu da fila ou foi trocado de lugar enquanto baixava.
		closeQuiet(r)
		p.ensurePreparingLocked()
		p.idleIfEmptyLocked()
		return
	}
	if err != nil {
		log.Printf("[music] falha ao preparar %s: %v", it.Track.VideoID, err)
		p.queue.PopHead()
		removeFiles(it)
		p.deps.Notify.Public(it.TextChannelID, TextFailed(it.Track.Title, it.RequestedBy.Username, p.ChannelName))
		p.ensurePreparingLocked()
		if p.now == nil && p.queue.Len() == 0 && len(p.preparing) == 0 {
			p.startIdleLocked()
		}
		p.deps.Notify.PublishState(p)
		return
	}
	it.AudioPath = path
	p.nextTag = it.ID
	p.mixer.SetNext(it.ID, r)
}
