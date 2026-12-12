package familydefaults

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"testing"
)

type failingConnector struct{ err error }

func (c failingConnector) Connect(context.Context) (driver.Conn, error) {
	return failingConn(c), nil
}

func (failingConnector) Driver() driver.Driver { return failingDriver{} }

type failingDriver struct{}

func (failingDriver) Open(string) (driver.Conn, error) { return nil, errors.New("unexpected Open") }

type failingConn struct{ err error }

func (c failingConn) Prepare(string) (driver.Stmt, error) {
	return nil, errors.New("unexpected Prepare")
}
func (failingConn) Close() error              { return nil }
func (failingConn) Begin() (driver.Tx, error) { return nil, errors.New("unexpected Begin") }
func (c failingConn) QueryContext(context.Context, string, []driver.NamedValue) (driver.Rows, error) {
	return nil, c.err
}

func TestMemberDefaultsPropagatesReadFailure(t *testing.T) {
	readErr := errors.New("database unavailable")
	db := sql.OpenDB(failingConnector{err: readErr})
	defer func() { _ = db.Close() }()

	_, err := NewPostgresStore(db).MemberDefaults(context.Background(), "family-1")
	if !errors.Is(err, readErr) {
		t.Fatalf("MemberDefaults error = %v, want %v", err, readErr)
	}
}
