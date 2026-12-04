import { parseRoute } from "./lib/route";
import MapPage from "./pages/MapPage";
import ProfilePage from "./pages/ProfilePage";

function App() {
  const route = parseRoute(window.location.pathname);
  return route.page === "profile" ? <ProfilePage userId={route.userId} /> : <MapPage />;
}

export default App;
