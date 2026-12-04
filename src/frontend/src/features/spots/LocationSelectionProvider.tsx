import { useState } from "react";
import { LocationSelectionContext } from "./locationSelectionContext";

function LocationSelectionProvider({ children }: { children: React.ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <LocationSelectionContext.Provider value={{ selectedId, select: setSelectedId }}>
      {children}
    </LocationSelectionContext.Provider>
  );
}

export default LocationSelectionProvider;
