package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"reflect"
	"slices"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/oauth2"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/seed"
)

// newTestPool creates a database of its own, so that the tests never touch the
// data of the development database.
func newTestPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	ctx := context.Background()
	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		t.Skip("DATABASE_URL is not set")
	}
	admin, err := pgx.Connect(ctx, databaseURL)
	if err != nil {
		t.Fatal(err)
	}
	name := "test_" + strings.ToLower(oauth2.GenerateVerifier()[:12])
	ident := pgx.Identifier{name}.Sanitize()
	if _, err := admin.Exec(ctx, "CREATE DATABASE "+ident); err != nil {
		t.Fatal(err)
	}
	cfg, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		t.Fatal(err)
	}
	cfg.ConnConfig.Database = name
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		pool.Close()
		if _, err := admin.Exec(ctx, "DROP DATABASE "+ident); err != nil {
			t.Error(err)
		}
		admin.Close(ctx)
	})
	if err := migrate(pool); err != nil {
		t.Fatal(err)
	}
	return pool
}

func TestAPI(t *testing.T) {
	pool := newTestPool(t)
	for range 2 { // Seeding again must not duplicate anything.
		if _, err := seed.Run(context.Background(), pool); err != nil {
			t.Fatal(err)
		}
	}

	var challenge string
	google := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/token":
			if oauth2.S256ChallengeFromVerifier(r.FormValue("code_verifier")) != challenge {
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			w.Write([]byte(`{"access_token":"at","token_type":"Bearer"}`))
		case "/userinfo":
			w.Write([]byte(`{"sub":"1","email":"a@example.com","name":"Alice"}`))
		}
	}))
	defer google.Close()

	var h http.Handler
	site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { h.ServeHTTP(w, r) }))
	defer site.Close()
	s := newServer(pool, site.URL, "id", "secret")
	s.oauth.Endpoint = oauth2.Endpoint{AuthURL: google.URL + "/auth", TokenURL: google.URL + "/token"}
	s.userInfoURL = google.URL + "/userinfo"
	h = s.handler()

	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar, CheckRedirect: func(*http.Request, []*http.Request) error {
		return http.ErrUseLastResponse
	}}
	do := func(method, path, body string, want int, out any) *http.Response {
		t.Helper()
		req, _ := http.NewRequest(method, site.URL+path, strings.NewReader(body))
		res, err := client.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		if res.StatusCode != want {
			t.Fatalf("%s %s: status %d, want %d", method, path, res.StatusCode, want)
		}
		if out != nil {
			if err := json.NewDecoder(res.Body).Decode(out); err != nil {
				t.Fatal(err)
			}
		}
		return res
	}

	var spots []spot
	do("GET", "/api/spots", "", 200, &spots)
	if len(spots) != 197 {
		t.Fatalf("got %d spots", len(spots))
	}
	want := spot{
		ID: "2daf3937-73c4-4b99-8258-08d4727f4517", Name: "A&W 牧港店", Address: "〒901-2131 沖縄県浦添市牧港４丁目９−１",
		Lat: 26.266588, Lng: 127.728391, Appearances: []appearance{{YouTubeID: "mSzp7ldiOWY", Timestamp: 89}},
	}
	if !slices.ContainsFunc(spots, func(sp spot) bool { return reflect.DeepEqual(sp, want) }) {
		t.Fatalf("%+v is missing", want)
	}

	do("GET", "/api/me", "", 401, nil)
	do("PUT", "/api/me/visits/"+spots[0].ID, "", 401, nil)

	startLogin := func() string {
		t.Helper()
		to, _ := url.Parse(do("GET", "/api/auth/google/login", "", 302, nil).Header.Get("Location"))
		challenge = to.Query().Get("code_challenge")
		return to.Query().Get("state")
	}
	startLogin()
	if to := do("GET", "/api/auth/google/callback?code=c&state=forged", "", 302, nil).Header.Get("Location"); !strings.HasSuffix(to, "?login=failed") {
		t.Fatalf("a forged state was redirected to %s", to)
	}
	do("GET", "/api/me", "", 401, nil)
	do("GET", "/api/auth/google/callback?code=c&state="+startLogin(), "", 302, nil)

	var user me
	do("GET", "/api/me", "", 200, &user)
	if user.DisplayName != "Alice" || user.ProfilePublic || len(user.VisitedSpotIDs) != 0 {
		t.Fatalf("unexpected user %+v", user)
	}

	do("PUT", "/api/me/visits/"+spots[0].ID, "", 204, nil)
	do("PUT", "/api/me/visits/"+spots[0].ID, "", 204, nil)
	do("PUT", "/api/me/visits/"+spots[1].ID, "", 204, nil)
	do("DELETE", "/api/me/visits/"+spots[1].ID, "", 204, nil)
	do("PUT", "/api/me/visits/00000000-0000-0000-0000-000000000000", "", 404, nil)
	do("PUT", "/api/me/visits/x", "", 404, nil)

	do("GET", "/api/users/"+user.ID, "", 404, nil)
	do("PATCH", "/api/me", `{"displayName":" ","profilePublic":true}`, 422, nil)
	do("PATCH", "/api/me", `{"displayName":"Bob","profilePublic":true}`, 200, nil)
	var profile map[string]any
	do("GET", "/api/users/"+user.ID, "", 200, &profile)
	ids, _ := profile["visitedSpotIds"].([]any)
	if len(profile) != 2 || profile["displayName"] != "Bob" || len(ids) != 1 || ids[0] != spots[0].ID {
		t.Fatalf("unexpected profile %v", profile)
	}

	req, _ := http.NewRequest("DELETE", site.URL+"/api/session", nil)
	req.Header.Set("Origin", "https://evil.example")
	res, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != http.StatusForbidden {
		t.Fatalf("a cross-origin request got %d", res.StatusCode)
	}

	do("DELETE", "/api/session", "", 204, nil)
	do("GET", "/api/me", "", 401, nil)
	do("DELETE", "/api/session", "", 204, nil)
}

func TestInitialDisplayName(t *testing.T) {
	for name, want := range map[string]string{
		" Alice ":               "Alice",
		"  ":                    "ユーザー",
		strings.Repeat("あ", 51): strings.Repeat("あ", 50),
	} {
		if got := initialDisplayName(name); got != want {
			t.Errorf("initialDisplayName(%q) = %q, want %q", name, got, want)
		}
	}
}
