package http

import (
	"bytes"
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
)

type fileDeliveryTestReader struct{ *bytes.Reader }

func (fileDeliveryTestReader) Close() error { return nil }

func fileDeliveryRequest(method, path, fileID string) *http.Request {
	r := httptest.NewRequest(method, path, nil)
	ctx := chi.NewRouteContext()
	ctx.URLParams.Add("fileId", fileID)
	return r.WithContext(context.WithValue(r.Context(), chi.RouteCtxKey, ctx))
}

func TestFileDeliveryHandlerReturnsNotModifiedWithoutOpeningObject(t *testing.T) {
	const etag = `"immutable-representation"`
	openCalls := 0
	h := NewFileDeliveryHandler(FileDeliveryOperations{Thumbnail: func(context.Context, string) (FileDelivery, error) {
		return FileDelivery{
			ContentType: "image/jpeg",
			ETag:        etag,
			Open: func() (io.ReadSeekCloser, error) {
				openCalls++
				return fileDeliveryTestReader{bytes.NewReader([]byte("jpeg"))}, nil
			},
		}, nil
	}})
	req := fileDeliveryRequest(http.MethodGet, "/api/files/file-1/thumbnail", "file-1")
	req.Header.Set("If-None-Match", etag)
	response := httptest.NewRecorder()

	h.Thumbnail(response, req)

	if response.Code != http.StatusNotModified {
		t.Fatalf("status=%d, want %d", response.Code, http.StatusNotModified)
	}
	if response.Body.Len() != 0 {
		t.Fatalf("304 response body=%q, want empty", response.Body.String())
	}
	if openCalls != 0 {
		t.Fatalf("object opened %d times for matching ETag, want 0", openCalls)
	}
	if got := response.Header().Get("ETag"); got != etag {
		t.Fatalf("ETag=%q, want %q", got, etag)
	}
	if got := response.Header().Get("Cache-Control"); got != "private, max-age=0, must-revalidate" {
		t.Fatalf("Cache-Control=%q", got)
	}
}

func TestFileDeliveryHandlerServesByteRangesFromObjectStream(t *testing.T) {
	const content = "0123456789"
	h := NewFileDeliveryHandler(FileDeliveryOperations{Download: func(context.Context, string) (FileDelivery, error) {
		return FileDelivery{
			ContentType:  "application/octet-stream",
			OriginalName: "data.bin",
			ETag:         `"data-v1"`,
			LastModified: time.Date(2026, time.January, 2, 3, 4, 5, 0, time.UTC),
			Open: func() (io.ReadSeekCloser, error) {
				return fileDeliveryTestReader{bytes.NewReader([]byte(content))}, nil
			},
		}, nil
	}})
	req := fileDeliveryRequest(http.MethodGet, "/api/files/file-1/download", "file-1")
	req.Header.Set("Range", "bytes=2-5")
	response := httptest.NewRecorder()

	h.Download(response, req)

	if response.Code != http.StatusPartialContent {
		t.Fatalf("status=%d, want %d", response.Code, http.StatusPartialContent)
	}
	if got, want := response.Body.String(), content[2:6]; got != want {
		t.Fatalf("body=%q, want %q", got, want)
	}
	if got := response.Header().Get("Content-Range"); got != "bytes 2-5/10" {
		t.Fatalf("Content-Range=%q", got)
	}
	if got := response.Header().Get("Accept-Ranges"); got != "bytes" {
		t.Fatalf("Accept-Ranges=%q", got)
	}
	if got := response.Header().Get("Content-Disposition"); !strings.Contains(got, "attachment;") {
		t.Fatalf("Content-Disposition=%q, want attachment", got)
	}
}
