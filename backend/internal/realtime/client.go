package realtime

import (
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

const (
	// writeWait is how long a single write to the browser may take.
	writeWait = 10 * time.Second
	// pongWait is how long we wait for any sign of life (a pong) from the
	// browser before treating the connection as dead.
	pongWait = 60 * time.Second
	// pingPeriod must be shorter than pongWait so a ping (and its pong)
	// always arrives in time on a healthy connection.
	pingPeriod = 50 * time.Second
	// maxMessageSize limits what the browser may send; after the auth
	// message it isn't expected to send anything at all.
	maxMessageSize = 4096
	// sendBuffer is how many events may queue up for one connection before
	// it is considered too slow and dropped.
	sendBuffer = 64
)

// client is one open browser connection. Each client runs two goroutines:
//   - readLoop only reads (pongs, and the browser closing the connection)
//   - writeLoop is the only one that writes (events and pings)
//
// gorilla/websocket allows at most one concurrent reader and one concurrent
// writer per connection, which this split guarantees.
type client struct {
	hub    *Hub
	userID uuid.UUID
	conn   *websocket.Conn
	send   chan []byte // events waiting to be written; closed by Hub.unregister
}

// readLoop runs until the connection fails or is closed, then unregisters
// the client. It discards anything the browser sends.
func (c *client) readLoop() {
	defer func() {
		c.hub.unregister(c)
		c.conn.Close()
	}()

	c.conn.SetReadLimit(maxMessageSize)
	c.conn.SetReadDeadline(time.Now().Add(pongWait))
	c.conn.SetPongHandler(func(string) error {
		// Every pong extends the deadline; without pongs ReadMessage times out.
		return c.conn.SetReadDeadline(time.Now().Add(pongWait))
	})

	for {
		if _, _, err := c.conn.ReadMessage(); err != nil {
			return
		}
	}
}

// writeLoop sends queued events and periodic pings until the send channel
// is closed or a write fails.
func (c *client) writeLoop() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()

	for {
		select {
		case msg, ok := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				// The hub dropped this client: say goodbye and stop.
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := c.conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
