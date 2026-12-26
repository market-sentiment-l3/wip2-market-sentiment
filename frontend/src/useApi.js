import { useEffect, useState } from 'react';
import { apiGet } from './lib/api.js';

export function useApi(pfad) {
  const [stand, setStand] = useState({});
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!pfad) return;
    const controller = new AbortController();
    const { signal } = controller;
    apiGet(pfad, { signal }).then(daten => {
      if (!signal.aborted) setStand({ pfad, version, daten });
    }).catch(error => {
      if (!signal.aborted) setStand({ pfad, version, fehler: error.message });
    });
    return () => controller.abort();
  }, [pfad, version]);
  const aktuell = stand.pfad === pfad && stand.version === version ? stand : {};
  return { ...aktuell, laden: !!pfad && !aktuell.daten && !aktuell.fehler, neu: () => setVersion(v => v + 1) };
}
