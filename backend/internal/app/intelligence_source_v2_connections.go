package app

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"errors"
	"net/http"
	"strings"

	adapterintelligencesourcev2 "stovo-messenger/backend/internal/adapters/intelligencesourcev2"
	httptransport "stovo-messenger/backend/internal/transport/http"
)

func (s *Server) rotateIntelligenceSourceV2Credential(ctx context.Context, request *http.Request, clientID, clientSecret, connectionID, oldCredential, redirectURI string) (httptransport.IntelligenceSourceV2CredentialResponse, error) {
	if err := s.requireIntelligenceSourceV2ConsentEnabled(); err != nil {
		return httptransport.IntelligenceSourceV2CredentialResponse{}, err
	}
	if err := s.intelligenceSourceV2ConsentRateLimit(ctx, request, "rotate", 30); err != nil {
		return httptransport.IntelligenceSourceV2CredentialResponse{}, err
	}
	if err := s.validateIntelligenceSourceV2ClientAuthentication(clientID, clientSecret); err != nil {
		return httptransport.IntelligenceSourceV2CredentialResponse{}, err
	}
	if !containsExactString(s.cfg.IntelligenceOIDCRedirectURIs, redirectURI) {
		return httptransport.IntelligenceSourceV2CredentialResponse{}, httptransport.ErrIntelligenceSourceV2ConsentInvalidRequest
	}
	if strings.TrimSpace(connectionID) == "" || len(connectionID) > 256 || oldCredential == "" || len(oldCredential) > 128 {
		return httptransport.IntelligenceSourceV2CredentialResponse{}, httptransport.ErrIntelligenceSourceV2ConsentInvalidRequest
	}
	rawCredential, err := randomToken()
	if err != nil {
		return httptransport.IntelligenceSourceV2CredentialResponse{}, httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	oldDigest := sha256.Sum256([]byte(oldCredential))
	newDigest := sha256.Sum256([]byte(rawCredential))
	now := s.intelligenceOIDCNow()
	expiresAt := now.Add(intelligenceSourceV2CredentialTTL)
	rotated, err := s.intelligenceSourceV2Persistence().RotateCredential(ctx, connectionID, oldDigest[:], newDigest[:], expiresAt, now)
	if errors.Is(err, sql.ErrNoRows) || errors.Is(err, adapterintelligencesourcev2.ErrNotFound) {
		return httptransport.IntelligenceSourceV2CredentialResponse{}, httptransport.ErrIntelligenceSourceV2ConsentInvalidRequest
	}
	if err != nil {
		return httptransport.IntelligenceSourceV2CredentialResponse{}, httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	return httptransport.IntelligenceSourceV2CredentialResponse{
		ConnectionID: connectionID, ScopeKind: rotated.ScopeKind, ScopeID: rotated.ScopeID, ChatID: rotated.ChatID, SourceCredential: rawCredential, TokenType: "Bearer",
		ExpiresIn: int64(intelligenceSourceV2CredentialTTL.Seconds()), Grants: rotated.Grants,
	}, nil
}
func (s *Server) revokeIntelligenceSourceV2Connection(ctx context.Context, _ *http.Request, principal httptransport.IntelligenceSourceV2ConsentPrincipal, connectionID, grantType string) error {
	if s.intelligenceSourceV2Persistence() == nil {
		return httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	if err := s.requireActiveIntelligenceSourceV2Principal(ctx, principal); err != nil {
		return err
	}
	now := s.intelligenceOIDCNow()
	err := s.intelligenceSourceV2Persistence().Revoke(ctx, connectionID, principal.UserID, grantType, now)
	if errors.Is(err, adapterintelligencesourcev2.ErrNotFound) {
		return httptransport.ErrIntelligenceSourceV2ConsentNotFound
	}
	if err != nil {
		return httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	return nil
}

// revokeIntelligenceSourceV2ConnectionAsClient lets the configured Intelligence
// service revoke the exact Messenger-issued connection when its user deletes
// the local link. Client authentication is required and the owner is resolved
// from the connection record, never supplied by the caller.
func (s *Server) revokeIntelligenceSourceV2ConnectionAsClient(ctx context.Context, request *http.Request, clientID, clientSecret, connectionID string) error {
	if err := s.requireIntelligenceSourceV2ConsentEnabled(); err != nil {
		return err
	}
	if err := s.intelligenceSourceV2ConsentRateLimit(ctx, request, "client-revoke", 30); err != nil {
		return err
	}
	if err := s.validateIntelligenceSourceV2ClientAuthentication(clientID, clientSecret); err != nil {
		return err
	}
	if strings.TrimSpace(connectionID) == "" || len(connectionID) > 256 {
		return httptransport.ErrIntelligenceSourceV2ConsentInvalidRequest
	}
	var principal httptransport.IntelligenceSourceV2ConsentPrincipal
	var revokedAt sql.NullTime
	err := s.sqlDB.QueryRowContext(ctx, `
		SELECT c.principal_user_id,i.family_id,c.revoked_at
		FROM public.intelligence_source_v2_connections c
		JOIN public.intelligence_installations i ON i.id=c.installation_id AND i.enabled
		WHERE c.id=$1`, connectionID).Scan(&principal.UserID, &principal.FamilyID, &revokedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return httptransport.ErrIntelligenceSourceV2ConsentNotFound
	}
	if err != nil {
		return httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	if revokedAt.Valid {
		return nil
	}
	persistence := s.intelligenceSourceV2Persistence()
	if persistence == nil {
		return httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	err = persistence.Revoke(ctx, connectionID, principal.UserID, "", s.intelligenceOIDCNow())
	if errors.Is(err, adapterintelligencesourcev2.ErrNotFound) {
		return httptransport.ErrIntelligenceSourceV2ConsentNotFound
	}
	if err != nil {
		return httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	return nil
}

func (s *Server) requireIntelligenceSourceV2ConsentEnabled() error {
	if s.sqlDB == nil || !s.cfg.IntelligenceSourceEnabled || !s.cfg.IntelligenceOIDCEnabled || s.cfg.IntelligenceOIDCClientID == "" || s.cfg.IntelligenceOIDCClientSecret == "" || len(s.cfg.IntelligenceOIDCRedirectURIs) == 0 {
		return httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	return nil
}

// authenticateIntelligenceSourceV2Credential deliberately excludes v1 source
// credentials. V2 handlers can use this resolver without making a v2 bearer
// valid on the legacy v1 source routes.
func (s *Server) authenticateIntelligenceSourceV2Credential(ctx context.Context, token string) (httptransport.IntelligenceSourceIdentity, error) {
	if s.sqlDB == nil || strings.TrimSpace(token) == "" {
		return httptransport.IntelligenceSourceIdentity{}, httptransport.ErrIntelligenceSourceUnauthorized
	}
	digest := sha256.Sum256([]byte(token))
	var identity httptransport.IntelligenceSourceIdentity
	var scopedChatCount int
	err := s.sqlDB.QueryRowContext(ctx, `
		SELECT i.id,i.tenant_id,c.id,i.family_id,c.principal_user_id,i.enabled,c.enabled,c.scope_kind,
		       COALESCE(CASE WHEN c.scope_kind='chat' THEN (SELECT scope.chat_id FROM public.intelligence_source_v2_connection_chats scope WHERE scope.connection_id=c.id LIMIT 1) END,''),
		       (SELECT count(*) FROM public.intelligence_source_v2_connection_chats scope WHERE scope.connection_id=c.id)
		FROM public.intelligence_source_v2_connections c
		JOIN public.intelligence_installations i ON i.id=c.installation_id
		JOIN public.users u ON u.id=c.principal_user_id AND u.family_id=i.family_id
		JOIN public.families f ON f.id=i.family_id
		WHERE c.credential_hash=$1 AND c.revoked_at IS NULL
		  AND c.credential_expires_at>now() AND u.is_active=1`, digest[:]).Scan(
		&identity.InstallationID, &identity.TenantID, &identity.ConnectionID, &identity.FamilyID,
		&identity.PrincipalUserID, &identity.InstallationEnabled, &identity.ConnectionEnabled, &identity.ScopeKind, &identity.ChatID, &scopedChatCount)
	if errors.Is(err, sql.ErrNoRows) {
		return httptransport.IntelligenceSourceIdentity{}, httptransport.ErrIntelligenceSourceUnauthorized
	}
	if err != nil {
		return httptransport.IntelligenceSourceIdentity{}, httptransport.ErrIntelligenceSourceUnavailable
	}
	if (identity.ScopeKind == "chat" && scopedChatCount != 1) || (identity.ScopeKind == "space" && scopedChatCount == 0) {
		return httptransport.IntelligenceSourceIdentity{}, httptransport.ErrIntelligenceSourceForbidden
	}
	return identity, nil
}

func (s *Server) validIntelligenceSourceV2Client(clientID, redirectURI string) bool {
	return clientID == s.cfg.IntelligenceOIDCClientID && containsExactString(s.cfg.IntelligenceOIDCRedirectURIs, redirectURI)
}

func (s *Server) validateIntelligenceSourceV2ClientAuthentication(clientID, clientSecret string) error {
	secretMatches := len(clientSecret) == len(s.cfg.IntelligenceOIDCClientSecret) && subtle.ConstantTimeCompare([]byte(clientSecret), []byte(s.cfg.IntelligenceOIDCClientSecret)) == 1
	if clientID != s.cfg.IntelligenceOIDCClientID || !secretMatches {
		return httptransport.ErrIntelligenceSourceV2ConsentInvalidClient
	}
	return nil
}

func httptransportConsentParametersValid(parameters httptransport.IntelligenceSourceV2ConsentParameters) bool {
	return parameters.ClientID != "" && len(parameters.ClientID) <= 256 && parameters.RedirectURI != "" && len(parameters.RedirectURI) <= 2048 && validIntelligenceOIDCString(parameters.State, 512) && parameters.CodeChallengeMethod == "S256" && validIntelligenceOIDCChallenge(parameters.CodeChallenge)
}

func (s *Server) requireActiveIntelligenceSourceV2Principal(ctx context.Context, principal httptransport.IntelligenceSourceV2ConsentPrincipal) error {
	if s.sqlDB == nil || principal.UserID == "" || principal.FamilyID == "" {
		return httptransport.ErrIntelligenceSourceV2ConsentUnauthorized
	}
	var active bool
	err := s.sqlDB.QueryRowContext(ctx, `SELECT true FROM public.users WHERE id=$1 AND family_id=$2 AND is_active=1`, principal.UserID, principal.FamilyID).Scan(&active)
	if errors.Is(err, sql.ErrNoRows) {
		return httptransport.ErrIntelligenceSourceV2ConsentUnauthorized
	}
	if err != nil {
		return httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	return nil
}

func (s *Server) intelligenceSourceV2EnabledInstallation(ctx context.Context, familyID string) (string, error) {
	if s.sqlDB == nil || familyID == "" {
		return "", httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	rows, err := s.sqlDB.QueryContext(ctx, `SELECT id FROM public.intelligence_installations WHERE family_id=$1 AND enabled ORDER BY id LIMIT 2`, familyID)
	if err != nil {
		return "", httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	defer func() { _ = rows.Close() }()
	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return "", httptransport.ErrIntelligenceSourceV2ConsentUnavailable
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil || len(ids) != 1 {
		return "", httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	return ids[0], nil
}

func (s *Server) intelligenceSourceV2ConsentRateLimit(ctx context.Context, request *http.Request, operation string, limit int) error {
	if s.cache == nil {
		return httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	count, err := s.cache.Increment(ctx, "intelligence-source-v2-consent:"+operation+":"+s.getClientIP(request), 60)
	if err != nil {
		return httptransport.ErrIntelligenceSourceV2ConsentUnavailable
	}
	if count > int64(limit) {
		return httptransport.ErrIntelligenceSourceV2ConsentRateLimited
	}
	return nil
}
