import { useEffect, useState } from 'react';
import { movieSlug } from '../../utils/movie-id-utils.js';
import {
  getMovieDetail,
  getMovies,
  getShowtimesForDate,
  getWeekdayForDate,
} from '../../api/booking-api.js';

export async function resolveMovieId(identifier, signal) {
  if (/^\d+$/.test(identifier)) return identifier;

  const movies = await getMovies(signal);
  const normalizedIdentifier = identifier.trim().toLowerCase();
  const movie = movies.find((item) => (
    movieSlug(item).toLowerCase() === normalizedIdentifier
  ));

  return movie?.movieId == null ? null : String(movie.movieId);
}

export function useMovieDetail(identifier, dates = []) {
  const [state, setState] = useState({ movie: null, loading: true, error: null });
  const requestKey = JSON.stringify([identifier, dates]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadMovie() {
      try {
        const id = await resolveMovieId(identifier, controller.signal);
        if (!id) {
          setState({ movie: null, loading: false, error: null, requestKey });
          return;
        }

        const movie = await getMovieDetail(id, controller.signal);
        const showtimes = dates.length ? {} : movie.showtimes;
        dates.forEach((date) => {
          const slots = getShowtimesForDate(movie.showtimes, date);
          if (!slots.length) return;
          const weekday = getWeekdayForDate(date);
          showtimes[weekday] = [...(showtimes[weekday] || []), ...slots];
        });
        setState({ movie: { ...movie, showtimes }, loading: false, error: null, requestKey });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({
          movie: null,
          loading: false,
          error: error.status === 404 ? null : error,
          requestKey,
        });
      }
    }

    loadMovie();
    return () => controller.abort();
  }, [identifier, dates, requestKey]);

  return state.requestKey === requestKey
    ? state
    : { movie: null, loading: true, error: null };
}
