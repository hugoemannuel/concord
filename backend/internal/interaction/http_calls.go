package interaction

import "sync"

const (
	// maxFailures: falhas seguidas até o endereço ser desligado.
	maxFailures = 20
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
	failures map[endpoint]int
}

type endpoint struct{ botID, url string }

func newHTTPCalls() *httpCalls {
	return &httpCalls{perBot: map[string]int{}, failures: map[endpoint]int{}}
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

func (h *httpCalls) worked(e endpoint) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.failures, e)
}

// failed conta a falha; true = foi a última que se tolera (e a conta recomeça).
func (h *httpCalls) failed(e endpoint) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.failures[e]++
	if h.failures[e] < maxFailures {
		return false
	}
	delete(h.failures, e)
	return true
}
