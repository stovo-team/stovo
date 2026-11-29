package http

import (
	"context"
	"errors"
	"io"
	stdhttp "net/http"
	"net/url"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
)

// FileDelivery is a persistence-neutral HTTP response model for binary file
// delivery. Open is called only after conditional request checks pass.
type FileDelivery struct {
	Open         func() (io.ReadSeekCloser, error)
	ContentType  string
	OriginalName string
	ETag         string
	LastModified time.Time
}

type FileDeliveryOperations struct {
	Download  func(context.Context, string) (FileDelivery, error)
	Thumbnail func(context.Context, string) (FileDelivery, error)
	StatusFor func(error) int
	DetailFor func(error) string
}

type FileDeliveryHandler struct{ operations FileDeliveryOperations }

func NewFileDeliveryHandler(operations FileDeliveryOperations) FileDeliveryHandler {
	return FileDeliveryHandler{operations: operations}
}

func (h FileDeliveryHandler) Download(w stdhttp.ResponseWriter, r *stdhttp.Request) {
	delivery, err := h.operations.Download(r.Context(), chi.URLParam(r, "fileId"))
	if err != nil {
		h.error(w, err)
		return
	}
	h.serve(w, r, delivery, true)
}

func (h FileDeliveryHandler) Thumbnail(w stdhttp.ResponseWriter, r *stdhttp.Request) {
	delivery, err := h.operations.Thumbnail(r.Context(), chi.URLParam(r, "fileId"))
	if err != nil {
		h.error(w, err)
		return
	}
	h.serve(w, r, delivery, false)
}

func (h FileDeliveryHandler) serve(w stdhttp.ResponseWriter, r *stdhttp.Request, delivery FileDelivery, attachment bool) {
	w.Header().Set("Content-Type", delivery.ContentType)
	// These endpoints re-authorize every request. Require a fresh validation
	// before browsers reuse a cached copy, and keep shared proxies out of it.
	w.Header().Set("Cache-Control", "private, max-age=0, must-revalidate")
	if delivery.ETag != "" {
		w.Header().Set("ETag", delivery.ETag)
	}
	if !delivery.LastModified.IsZero() {
		w.Header().Set("Last-Modified", delivery.LastModified.UTC().Format(stdhttp.TimeFormat))
	}
	if attachment {
		w.Header().Set("Content-Disposition", "attachment; filename*=UTF-8''"+url.QueryEscape(delivery.OriginalName))
	}
	if delivery.ETag != "" && ifNoneMatch(r.Header.Values("If-None-Match"), delivery.ETag) {
		w.WriteHeader(stdhttp.StatusNotModified)
		return
	}
	if delivery.Open == nil {
		h.error(w, errors.New("file stream is not available"))
		return
	}
	reader, err := delivery.Open()
	if err != nil {
		h.error(w, err)
		return
	}
	defer func() { _ = reader.Close() }()

	// If-None-Match takes precedence over If-Modified-Since. ServeContent
	// handles dates, ranges, and If-Range after the ETag comparison above.
	request := r
	if len(r.Header.Values("If-None-Match")) > 0 {
		request = r.Clone(r.Context())
		request.Header.Del("If-Modified-Since")
	}
	stdhttp.ServeContent(w, request, delivery.OriginalName, delivery.LastModified, reader)
}

func ifNoneMatch(values []string, etag string) bool {
	for _, value := range values {
		for _, candidate := range strings.Split(value, ",") {
			candidate = strings.TrimSpace(candidate)
			if candidate == "*" || strings.TrimPrefix(candidate, "W/") == etag {
				return true
			}
		}
	}
	return false
}

func (h FileDeliveryHandler) error(w stdhttp.ResponseWriter, err error) {
	status := stdhttp.StatusInternalServerError
	if h.operations.StatusFor != nil {
		status = h.operations.StatusFor(err)
	}
	detail := err.Error()
	if h.operations.DetailFor != nil {
		detail = h.operations.DetailFor(err)
	}
	writeFileAccess(w, status, map[string]string{"detail": detail})
}
