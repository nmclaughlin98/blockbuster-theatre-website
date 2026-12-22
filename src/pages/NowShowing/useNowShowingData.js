import { useCallback, useEffect, useRef, useState } from 'react';
import { getMovies } from '../../api/booking-api';
import { getCollections } from '../Collections/collectionApi';

const loaders = { movies: getMovies, collections: getCollections };

export function useNowShowingData(initialView, view) {
  const [data, setData] = useState({
    movies: { status: 'idle', items: [], error: null },
    collections: { status: 'idle', items: [], error: null },
  });
  const requests = useRef({});

  const load = useCallback((target, retry = false) => {
    const existing = requests.current[target];
    if (existing && (!retry || existing.status !== 'error')) return existing.promise;

    const controller = new AbortController();
    const request = { controller, status: 'loading' };
    requests.current[target] = request;
    setData((previous) => ({
      ...previous,
      [target]: { ...previous[target], status: 'loading', error: null },
    }));
    request.promise = loaders[target](controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          request.status = 'success';
          setData((previous) => ({ ...previous, [target]: { status: 'success', items, error: null } }));
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        request.status = 'error';
        console.error(`Failed to load ${target}.`);
        setData((previous) => ({ ...previous, [target]: { status: 'error', items: [], error } }));
      });
    return request.promise;
  }, []);

  useEffect(() => {
    let active = true;
    load(initialView).then(() => {
      if (active) load(initialView === 'movies' ? 'collections' : 'movies');
    });
    return () => {
      active = false;
      Object.values(requests.current).forEach(({ controller }) => controller.abort());
      requests.current = {};
    };
  }, [initialView, load]);

  useEffect(() => {
    load(view);
  }, [view, load]);

  return { data, load };
}
