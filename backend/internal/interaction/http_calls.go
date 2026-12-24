package interaction

import (
	"sync"
	"time"
)

const (
	// maxFailures: falhas seguidas até o endereço ser desligado.
	maxFailures = 20
	// failingFor: ... e há quanto tempo ele só falha. Sem isto, uma pessoa repetindo
	// um comando que quebra o bot, ou um deploy dele, o desligaria em segundos.
	failingFor = 10 * time.Minute
	// Chamadas ao mesmo tempo: um bot lento não ocupa o lugar dos outros.
	maxCalls       = 64
	maxCallsPerBot = 16
)

// httpCalls conta as chamadas em andamento e as falhas seguidas de cada endereço.
// Em memória: um reinício zera a conta, o que só dá mais uma chance.
type httpCalls struct {
	mu       sync.Mutex
	running  int
	perBot   map[string]int
	failures map[string]streak // por bot
}

// streak são as falhas seguidas de um endereço.
type streak struct {
	url   string
	count int
	since time.Time
}

func newHTTPCalls() *httpCalls {
	return &httpCalls{perBot: map[string]int{}, failures: map[string]streak{}}
}

func (h *httpCalls) acquire(botID string) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.running >= maxCalls || h.perBot[botID] >= maxCallsPerBot {
		return false
	}
	h.running++
	h.perBot[botID]++
	return true
}

func (h *httpCalls) release(botID string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.running--
	if h.perBot[botID]--; h.perBot[botID] == 0 {
		delete(h.perBot, botID)
	}
}

func (h *httpCalls) worked(botID string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.failures, botID)
}

// failed conta a falha; true = foi a última que se tolera (e a conta recomeça).
func (h *httpCalls) failed(botID, url string) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	run := h.failures[botID]
	if run.url != url {
		run = streak{url: url, since: time.Now()}
	}
	run.count++
	if run.count < maxFailures || time.Since(run.since) < failingFor {
		h.failures[botID] = run
		return false
	}
	delete(h.failures, botID)
	return true
}
