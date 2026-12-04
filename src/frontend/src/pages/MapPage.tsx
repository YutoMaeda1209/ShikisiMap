import AuthProvider from "../features/auth/AuthProvider";
import DialogHost from "../features/dialogs/DialogHost";
import MapLayout from "../features/sidebar/MapLayout";
import { VisitorStatus } from "../features/sidebar/SidebarStatus";
import LocationSelectionProvider from "../features/spots/LocationSelectionProvider";
import MapDataProvider from "../features/spots/MapDataProvider";
import UrlManager from "../features/spots/UrlManager";
import VisitsProvider from "../features/visits/VisitsProvider";

// The map with the visitor's own visit records.
function MapPage() {
  return (
    <AuthProvider>
      <LocationSelectionProvider>
        <VisitsProvider>
          <MapDataProvider>
            <MapLayout status={<VisitorStatus />} />
            <DialogHost />
            <UrlManager />
          </MapDataProvider>
        </VisitsProvider>
      </LocationSelectionProvider>
    </AuthProvider>
  );
}

export default MapPage;
