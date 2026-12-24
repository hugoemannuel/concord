package friendship

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestSendRequestHandler(t *testing.T) {
	casos := map[string]struct {
		actor, body string
		status      int
		resposta    string
	}{
		"pedido enviado": {"b", `{"username":"ana"}`, http.StatusCreated, `{"message":"friend request sent","result":"sent"}`},
		"json inválido":  {"b", `{`, http.StatusBadRequest, `{"error":"invalid request"}`},
		"sem usuário":    {"", `{"username":"ana"}`, http.StatusUnauthorized, `{"error":"unauthorized"}`},
		"usuário sumido": {"b", `{"username":"ninguem"}`, http.StatusNotFound, `"code":"user_not_found"`},
	}
	for nome, caso := range casos {
		t.Run(nome, func(t *testing.T) {
			s, _, _, _ := setup()
			gin.SetMode(gin.TestMode)
			router := gin.New()
			auth := func(c *gin.Context) {
				if caso.actor != "" {
					c.Set("userID", caso.actor)
				}
				c.Next()
			}
			FriendRoutes(router.Group("/api"), FriendshipHandler(s), auth)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/api/friends/request", strings.NewReader(caso.body)))
			if w.Code != caso.status || !strings.Contains(w.Body.String(), caso.resposta) {
				t.Fatalf("resposta = %d %s; quer %d com %s", w.Code, w.Body.String(), caso.status, caso.resposta)
			}
		})
	}
}

func TestRespondErrorTraduzCadaRecusa(t *testing.T) {
	gin.SetMode(gin.TestMode)
	for _, tt := range []struct {
		err    error
		status int
		code   string
	}{
		{ErrUserNotFound, http.StatusNotFound, "user_not_found"},
		{ErrFriendshipNotFound, http.StatusNotFound, "not_found"},
		{ErrNotBlocked, http.StatusNotFound, "not_blocked"},
		{ErrAlreadyFriends, http.StatusConflict, "already_friends"},
		{ErrFriendshipExists, http.StatusConflict, "request_exists"},
		{ErrYouBlocked, http.StatusConflict, "you_blocked"},
		{ErrRequestNotAllowed, http.StatusForbidden, "not_allowed"},
		{ErrCannotAddSelf, http.StatusBadRequest, "self"},
		{ErrBotUser, http.StatusBadRequest, "self"},
		{ErrBotFriend, http.StatusBadRequest, "bot"},
		{ErrNotPending, http.StatusBadRequest, "invalid_state"},
		{errors.New("detalhe do banco"), http.StatusInternalServerError, "internal"},
	} {
		rec := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(rec)
		respondError(c, tt.err)
		if rec.Code != tt.status || !strings.Contains(rec.Body.String(), `"code":"`+tt.code+`"`) || strings.Contains(rec.Body.String(), "banco") {
			t.Errorf("%v = %d %s; quer %d %s", tt.err, rec.Code, rec.Body, tt.status, tt.code)
		}
	}
}
