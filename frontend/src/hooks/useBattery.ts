import { useEffect, useState } from 'react';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

export function useBattery() {
  const [supported, setSupported] = useState<boolean>(false);
  const [level, setLevel] = useState<number | null>(null);
  const [charging, setCharging] = useState<boolean | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
    if (typeof nav.getBattery !== 'function') {
      setSupported(false);
      return;
    }

    let manager: BatteryManagerLike | null = null;
    const sync = () => {
      if (!manager) return;
      setLevel(Math.round(manager.level * 100));
      setCharging(manager.charging);
    };

    nav
      .getBattery()
      .then((bm) => {
        manager = bm;
        setSupported(true);
        sync();
        bm.addEventListener('levelchange', sync);
        bm.addEventListener('chargingchange', sync);
      })
      .catch(() => setSupported(false));

    return () => {
      if (manager) {
        manager.removeEventListener('levelchange', sync);
        manager.removeEventListener('chargingchange', sync);
      }
    };
  }, []);

  return { supported, level, charging };
}
