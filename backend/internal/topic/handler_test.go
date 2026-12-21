package topic

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/message"

	"github.com/gin-gonic/gin"
)

func TestRotasDosTopicos(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := newRig(t)
	topic := r.opened(t, "geral")
	router := gin.New()
	Routes(router.Group("/api"), NewHandler(r.Service), func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")) })
	call := func(user, method, path, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, "/api"+path, strings.NewReader(body))
		req.Header.Set("X-User", user)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)
		return w
	}
	one := "/topics/" + topic.ID
	tests := []struct {
		user, method, path, body string
		status                   int
		contains                 string
	}{
		{"bia", "GET", one, "", 200, `"joined":false`},
		{"bia", "PUT", one + "/members/me", "", 200, `"joined":true`},
		{"bia", "GET", one + "/members", "", 200, `["ana","bia"]`},
		{"bia", "DELETE", one + "/members/me", "", 200, `"joined":false`},
		{"bia", "PATCH", one, `{"name":"x"}`, 403, "missing_permission"},
		{"ana", "PATCH", one, `{"name":"Picolé"}`, 200, "Picolé"},
		{"ana", "PATCH", one, `{`, 400, "invalid_request"},
		{"ana", "PATCH", one, `{"auto_archive_minutes":3}`, 400, "invalid_archive"},
		{"ana", "GET", "/channels/geral/topics", "", 200, `"topics":[{`},
		{"ana", "GET", "/channels/geral/topics?status=archived", "", 200, `"topics":[]`},
		{"ana", "GET", "/channels/geral/topics?cursor=lixo", "", 400, "invalid_cursor"},
		{"ana", "GET", "/servers/s1/topics", "", 200, `"topics"`},
		{"ana", "POST", "/channels/geral/topics", `{"name":"x","source_message_id":"m1"}`, 201, `"source_message_id":"m1"`},
		{"bia", "POST", "/channels/geral/topics", `{"name":"y","source_message_id":"m1"}`, 409, `"topic":{`},
		{"ana", "POST", "/channels/geral/topics", `{`, 400, "invalid_request"},
		{"ana", "POST", "/channels/geral/topics", `{"name":""}`, 400, "invalid_name"},
		{"ana", "DELETE", one, "", 403, "missing_permission"},
		{"mod", "DELETE", one, "", 200, ""},
		{"mod", "GET", one, "", 404, "topic_not_found"},
		{"", "GET", one, "", 401, ""},
		{"", "PATCH", one, `{}`, 401, ""},
		{"", "DELETE", one, "", 401, ""},
		{"", "GET", one + "/members", "", 401, ""},
		{"", "GET", "/servers/s1/topics", "", 401, ""},
		{"", "GET", "/channels/geral/topics", "", 401, ""},
		{"", "POST", "/channels/geral/topics", `{}`, 401, ""},
	}
	for _, tt := range tests {
		w := call(tt.user, tt.method, tt.path, tt.body)
		if w.Code != tt.status || !strings.Contains(w.Body.String(), tt.contains) {
			t.Errorf("%s %s (%s): %d %s", tt.method, tt.path, tt.user, w.Code, w.Body)
		}
	}

	r.slow.err = &message.SlowmodeError{RetryAfter: 3 * time.Second}
	if w := call("bia", "POST", "/channels/geral/topics", `{"name":"z"}`); w.Code != http.StatusTooManyRequests || !strings.Contains(w.Body.String(), `"retry_after":3`) {
		t.Errorf("modo lento: %d %s", w.Code, w.Body)
	}
	r.store.err = errors.New("banco fora")
	if w := call("bia", "GET", "/channels/geral/topics", ""); w.Code != http.StatusInternalServerError {
		t.Errorf("banco fora: %d %s", w.Code, w.Body)
	}
}
