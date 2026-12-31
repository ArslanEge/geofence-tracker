package realtime

import (
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"

	"geofence-tracker/backend/internal/auth"
)

const testSecret = "test-secret"

// dial opens a WebSocket to a test server running Handler.
func dial(t *testing.T, hub *Hub) *websocket.Conn {
	t.Helper()
	srv := httptest.NewServer(Handler(hub, testSecret))
	t.Cleanup(srv.Close)

	url := "ws" + strings.TrimPrefix(srv.URL, "http")
	conn, _, err := websocket.DefaultDialer.Dial(url, nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	t.Cleanup(func() { conn.Close() })
	conn.SetReadDeadline(time.Now().Add(5 * time.Second))
	return conn
}

func readEvent(t *testing.T, conn *websocket.Conn) map[string]any {
	t.Helper()
	var ev map[string]any
	if err := conn.ReadJSON(&ev); err != nil {
		t.Fatalf("read: %v", err)
	}
	return ev
}

func TestHandlerAuthenticatesAndDeliversEvents(t *testing.T) {
	hub := NewHub()
	userID := uuid.New()
	token, err := auth.GenerateToken(userID, testSecret, time.Hour)
	if err != nil {
		t.Fatal(err)
	}

	conn := dial(t, hub)
	if err := conn.WriteJSON(map[string]string{"type": "auth", "token": token}); err != nil {
		t.Fatal(err)
	}

	if ev := readEvent(t, conn); ev["type"] != EventReady {
		t.Fatalf("expected ready, got %v", ev)
	}

	deviceID := uuid.New()
	hub.Send(userID, Event{Type: EventPosition, Data: PositionData{DeviceID: deviceID, Lat: 52.5, Lon: 13.4}})

	ev := readEvent(t, conn)
	data, _ := ev["data"].(map[string]any)
	if ev["type"] != EventPosition || data["device_id"] != deviceID.String() || data["lat"] != 52.5 {
		t.Fatalf("unexpected event %v", ev)
	}
}

func TestHandlerRejectsInvalidToken(t *testing.T) {
	conn := dial(t, NewHub())
	if err := conn.WriteJSON(map[string]string{"type": "auth", "token": "not-a-jwt"}); err != nil {
		t.Fatal(err)
	}

	_, _, err := conn.ReadMessage()
	if !websocket.IsCloseError(err, websocket.ClosePolicyViolation) {
		t.Fatalf("expected close 1008 (policy violation), got %v", err)
	}
}
