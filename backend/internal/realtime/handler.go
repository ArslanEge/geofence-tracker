package realtime

import (
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"

	"geofence-tracker/backend/internal/auth"
)

// authWait is how long a new connection has to send its auth message.
const authWait = 10 * time.Second

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	// gorilla rejects cross-origin requests by default to stop other sites
	// from riding on the user's cookies. We don't use cookies: a connection
	// is only useful after it sends a valid JWT, which another site can't
	// get. So any origin may connect (e.g. the Vite dev server on :5173).
	CheckOrigin: func(r *http.Request) bool { return true },
}

type authMessage struct {
	Type  string `json:"type"`
	Token string `json:"token"`
}

// Handler serves GET /ws. It upgrades the request to a WebSocket, waits for
// the auth message, and then streams the user's events until either side
// closes the connection.
func Handler(hub *Hub, jwtSecret string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			return // Upgrade has already written an HTTP error response
		}

		userID, err := authenticate(conn, jwtSecret)
		if err != nil {
			conn.WriteControl(websocket.CloseMessage,
				websocket.FormatCloseMessage(websocket.ClosePolicyViolation, "authentication failed"),
				time.Now().Add(writeWait))
			conn.Close()
			return
		}

		c := &client{hub: hub, userID: userID, conn: conn, send: make(chan []byte, sendBuffer)}

		// Queue "ready" before registering, so it is always the first message
		// and every event after it is delivered. The browser (re)loads its
		// data when it sees "ready", so nothing falls in between.
		ready, _ := json.Marshal(Event{Type: EventReady})
		c.send <- ready
		hub.register(c)

		// Run both loops on their own goroutines and return right away, so
		// the request (r, w and their buffers) can be garbage collected while
		// the connection stays open. This follows gorilla/websocket's own
		// chat example.
		go c.writeLoop()
		go c.readLoop()
	}
}

// authenticate reads the first message, which must be
// {"type":"auth","token":"<JWT>"}, and returns the token's user.
func authenticate(conn *websocket.Conn, jwtSecret string) (uuid.UUID, error) {
	conn.SetReadLimit(maxMessageSize)
	conn.SetReadDeadline(time.Now().Add(authWait))

	var msg authMessage
	if err := conn.ReadJSON(&msg); err != nil {
		return uuid.Nil, err
	}
	if msg.Type != "auth" {
		return uuid.Nil, errors.New("first message must be an auth message")
	}

	claims, err := auth.ParseToken(msg.Token, jwtSecret)
	if err != nil {
		return uuid.Nil, err
	}
	return claims.UserID, nil
}
