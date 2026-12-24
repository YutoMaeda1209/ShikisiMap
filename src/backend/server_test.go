package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"reflect"
	"slices"
	"strings"
	"testing"

	"golang.org/x/oauth2"
	"gorm.io/gorm"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/seed"
)

// newTestDB creates a database of its own, so that the tests never touch the
// data of the development database.
func newTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		t.Skip("DATABASE_URL is not set")
	}
	open := func(url string) *gorm.DB {
		t.Helper()
		db, err := openDB(url)
		if err != nil {
			t.Fatal(err)
		}
		return db
	}
	closeDB := func(db *gorm.DB) {
		if sqlDB, err := db.DB(); err == nil {
			sqlDB.Close()
		}
	}

	admin := open(databaseURL)
	name := "test_" + strings.ToLower(rand.Text())
	if err := admin.Exec("CREATE DATABASE " + name).Error; err != nil {
		t.Fatal(err)
	}
	testURL, err := url.Parse(databaseURL)
	if err != nil {
		t.Fatal(err)
	}
	testURL.Path = "/" + name
	db := open(testURL.String())
	t.Cleanup(func() {
		closeDB(db)
		if err := admin.Exec("DROP DATABASE " + name).Error; err != nil {
			t.Error(err)
		}
		closeDB(admin)
	})
	if err := migrate(db); err != nil {
		t.Fatal(err)
	}
	return db
}

func TestAPI(t *testing.T) {
	db := newTestDB(t)
	if _, err := seed.Run(context.Background(), db); err != nil {
		t.Fatal(err)
	}
	if _, err := seed.Run(context.Background(), db); !errors.Is(err, seed.ErrNotEmpty) {
		t.Fatalf("seeding again returned %v", err)
	}

	var challenge string
	userInfo := `{"sub":"1","email":"a@example.com","email_verified":true,"name":"Alice"}`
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
			w.Write([]byte(userInfo))
		}
	}))
	defer google.Close()

	var h http.Handler
	site := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { h.ServeHTTP(w, r) }))
	defer site.Close()
	s := newServer(db, site.URL, "Admin@example.com", "id", "secret")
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

	do("GET", "/api/auth/google/callback?code=c&state="+startLogin(), "", 302, nil)
	var again me
	do("GET", "/api/me", "", 200, &again)
	if again.ID != user.ID || again.DisplayName != "Bob" {
		t.Fatalf("the second login gave %+v", again)
	}
	do("PATCH", "/api/me", `{"displayName":"Bob","profilePublic":false}`, 200, nil)
	do("GET", "/api/users/"+user.ID, "", 404, nil)

	newSpot := `{"name":" 新店 ","address":"香港","lat":22.3,"lng":114.2,"isClosed":true,"appearances":[
		{"youtubeId":"aaaaaaaaaaa","timestamp":5},{"youtubeId":"bbbbbbbbbbb","timestamp":0}]}`
	do("POST", "/api/admin/spots", newSpot, 403, nil)
	do("PUT", "/api/admin/spots/"+spots[0].ID, newSpot, 403, nil)
	do("DELETE", "/api/admin/spots/"+spots[0].ID, "", 403, nil)

	userInfo = `{"sub":"2","email":"admin@example.com","email_verified":false,"name":"Admin"}`
	if to := do("GET", "/api/auth/google/callback?code=c&state="+startLogin(), "", 302, nil).Header.Get("Location"); !strings.HasSuffix(to, "?login=failed") {
		t.Fatalf("an unverified email address was redirected to %s", to)
	}
	userInfo = strings.Replace(userInfo, "false", "true", 1)
	do("GET", "/api/auth/google/callback?code=c&state="+startLogin(), "", 302, nil)
	do("GET", "/api/me", "", 200, &again)
	if !again.IsAdmin || user.IsAdmin {
		t.Fatalf("isAdmin is %v for the admin and %v for others", again.IsAdmin, user.IsAdmin)
	}

	find := func(id string) *spot {
		t.Helper()
		var all []spot
		do("GET", "/api/spots", "", 200, &all)
		if i := slices.IndexFunc(all, func(sp spot) bool { return sp.ID == id }); i >= 0 {
			return &all[i]
		}
		return nil
	}
	var created spot
	do("POST", "/api/admin/spots", newSpot, 201, &created)
	want = spot{
		ID: created.ID, Name: "新店", Address: "香港", Lat: 22.3, Lng: 114.2, IsClosed: true,
		Appearances: []appearance{{YouTubeID: "aaaaaaaaaaa", Timestamp: 5}, {YouTubeID: "bbbbbbbbbbb"}},
	}
	if got := find(created.ID); got == nil || !reflect.DeepEqual(*got, want) || !reflect.DeepEqual(created, want) {
		t.Fatalf("created %+v, listed %+v", created, got)
	}
	do("PUT", "/api/admin/spots/"+created.ID, `{"name":"改名","address":"香港","lat":0,"lng":0,"isClosed":false,"appearances":[
		{"youtubeId":"bbbbbbbbbbb","timestamp":0},{"youtubeId":"aaaaaaaaaaa","timestamp":5}]}`, 200, nil)
	want = spot{ID: created.ID, Name: "改名", Address: "香港", Appearances: []appearance{want.Appearances[1], want.Appearances[0]}}
	if got := find(created.ID); got == nil || !reflect.DeepEqual(*got, want) {
		t.Fatalf("updated %+v", got)
	}
	for _, bad := range []string{
		strings.Replace(newSpot, " 新店 ", " ", 1),
		strings.Replace(newSpot, "22.3", "91", 1),
		strings.Replace(newSpot, "aaaaaaaaaaa", "a", 1),
		strings.Replace(newSpot, `"timestamp":5`, `"timestamp":2147483648`, 1),
		strings.Replace(strings.Replace(newSpot, "bbbbbbbbbbb", "aaaaaaaaaaa", 1), `"timestamp":0`, `"timestamp":5`, 1),
	} {
		do("POST", "/api/admin/spots", bad, 422, nil)
	}
	do("PUT", "/api/admin/spots/00000000-0000-0000-0000-000000000000", newSpot, 404, nil)
	do("DELETE", "/api/admin/spots/"+created.ID, "", 204, nil)
	do("DELETE", "/api/admin/spots/"+created.ID, "", 404, nil)
	do("DELETE", "/api/admin/spots/"+spots[0].ID, "", 409, nil) // Visited by the first user.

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
