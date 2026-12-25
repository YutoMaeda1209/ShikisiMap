import { useCallback, useEffect, useState } from "react";
import { fetchSpots, type Spot } from "../api";

function useSpots(onError: (message: string) => void) {
  const [spots, setSpots] = useState<Spot[]>([]);

  const reloadSpots = useCallback(
    () =>
      fetchSpots()
        .then(setSpots, () => onError("スポットを読み込めませんでした。")),
    [onError]
  );

  useEffect(() => {
    reloadSpots();
  }, [reloadSpots]);

  return { spots, reloadSpots };
}

export default useSpots;
