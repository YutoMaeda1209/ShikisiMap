package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"golang.org/x/oauth2"
)

const (
	sessionCookie   = "session"
	sessionLifetime = 30 * 24 * time.Hour

	// Holds the state and the PKCE verifier while the user is at Google.
	loginCookie     = "login"
	loginCookiePath = "/api/auth/google"
	loginLifetime   = 10 * time.Minute

	userIDKey = "userID"
)

func (s *server) setCookie(c *gin.Context, name, value, path string, maxAge time.Duration) {
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(name, value, int(maxAge.Seconds()), path, "", s.secureCookies(), true)
}

// Only the hash is stored, so a leaked database cannot be used to take over
// sessions.
func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func (s *server) login(c *gin.Context) {
	if s.oauth.ClientID == "" || s.oauth.ClientSecret == "" {
		s.loginFailed(c, errors.New("GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET are not set"))
		return
	}
	state, verifier := rand.Text(), oauth2.GenerateVerifier()
	s.setCookie(c, loginCookie, state+"."+verifier, loginCookiePath, loginLifetime)
	c.Redirect(http.StatusFound, s.oauth.AuthCodeURL(state, oauth2.S256ChallengeOption(verifier)))
}

func (s *server) loginFailed(c *gin.Context, err error) {
	log.Printf("login failed: %v", err)
	c.Redirect(http.StatusFound, s.publicOrigin+"/?login=failed")
}

func (s *server) loginCallback(c *gin.Context) {
	userID, err := s.completeLogin(c)
	s.setCookie(c, loginCookie, "", loginCookiePath, -time.Second)
	if err != nil {
		s.loginFailed(c, err)
		return
	}

	token := rand.Text()
	_, err = s.pool.Exec(c.Request.Context(),
		`INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
		userID, hashToken(token), time.Now().Add(sessionLifetime))
	if err != nil {
		s.loginFailed(c, err)
		return
	}
	s.setCookie(c, sessionCookie, token, "/api", sessionLifetime)
	c.Redirect(http.StatusFound, s.publicOrigin+"/")
}

// completeLogin exchanges the authorization code and returns the ID of the
// user, who is created on the first login.
func (s *server) completeLogin(c *gin.Context) (string, error) {
	cookie, err := c.Cookie(loginCookie)
	if err != nil {
		return "", errors.New("no login cookie")
	}
	state, verifier, _ := strings.Cut(cookie, ".")
	if state == "" || subtle.ConstantTimeCompare([]byte(c.Query("state")), []byte(state)) != 1 {
		return "", errors.New("state mismatch")
	}
	if e := c.Query("error"); e != "" {
		return "", fmt.Errorf("google returned %q", e)
	}

	ctx := c.Request.Context()
	token, err := s.oauth.Exchange(ctx, c.Query("code"), oauth2.VerifierOption(verifier))
	if err != nil {
		return "", err
	}
	res, err := s.oauth.Client(ctx, token).Get(s.userInfoURL)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return "", fmt.Errorf("userinfo returned %s", res.Status)
	}
	var info struct {
		Sub   string `json:"sub"`
		Email string `json:"email"`
		Name  string `json:"name"`
	}
	if err := json.NewDecoder(res.Body).Decode(&info); err != nil {
		return "", err
	}
	if info.Sub == "" {
		return "", errors.New("userinfo has no sub")
	}

	// The display name is left alone afterwards, as the user may have edited it.
	var userID string
	err = s.pool.QueryRow(ctx, `
		INSERT INTO users (google_sub, email, display_name) VALUES ($1, $2, $3)
		ON CONFLICT (google_sub) DO UPDATE SET email = EXCLUDED.email
		RETURNING id::text`, info.Sub, info.Email, initialDisplayName(info.Name)).Scan(&userID)
	return userID, err
}

// initialDisplayName fits the name of the Google account to the limits that
// updateMe enforces.
func initialDisplayName(name string) string {
	name = strings.TrimSpace(name)
	if runes := []rune(name); len(runes) > maxDisplayNameLength {
		name = strings.TrimSpace(string(runes[:maxDisplayNameLength]))
	}
	if name == "" {
		return "ユーザー"
	}
	return name
}

func (s *server) requireUser(c *gin.Context) {
	token, err := c.Cookie(sessionCookie)
	if err != nil {
		abort(c, http.StatusUnauthorized, "login required")
		return
	}
	var userID string
	err = s.pool.QueryRow(c.Request.Context(),
		`SELECT user_id::text FROM sessions WHERE token_hash = $1 AND expires_at > now()`,
		hashToken(token)).Scan(&userID)
	if errors.Is(err, pgx.ErrNoRows) {
		abort(c, http.StatusUnauthorized, "login required")
		return
	}
	if err != nil {
		internalError(c, err)
		return
	}
	c.Set(userIDKey, userID)
}

// logout also succeeds without a valid session, as the user is logged out then.
func (s *server) logout(c *gin.Context) {
	token, _ := c.Cookie(sessionCookie)
	if _, err := s.pool.Exec(c.Request.Context(),
		`DELETE FROM sessions WHERE token_hash = $1`, hashToken(token)); err != nil {
		internalError(c, err)
		return
	}
	s.setCookie(c, sessionCookie, "", "/api", -time.Second)
	c.Status(http.StatusNoContent)
}
