import { useCallback, useEffect, useState } from "react";
import { fetchSpots, type Spot } from "../api";

function useSpots(onError: (message: string) => void) {
  const [spots, setSpots] = useState<Spot[]>([]);
  // Also true after a failure.
  const [isLoaded, setIsLoaded] = useState(false);

  const reloadSpots = useCallback(
    () =>
      fetchSpots()
        .then(setSpots, () => onError("スポットを読み込めませんでした。"))
        .finally(() => setIsLoaded(true)),
    [onError]
  );

  useEffect(() => {
    reloadSpots();
  }, [reloadSpots]);

  return { spots, isLoaded, reloadSpots };
}

export default useSpots;
