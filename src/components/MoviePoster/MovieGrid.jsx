import { MovieCard } from './MovieCard';
import { movieId } from '../../utils/movie-id-utils';
import { PosterGrid } from './PosterGrid';

export function MovieGrid({ movies, comingSoon = false, containerRef, loading }) {
  if (!movies.length) return <p>{comingSoon ? 'No upcoming movies available.' : 'No movies available for this search.'}</p>;
  return (
    <PosterGrid containerRef={containerRef}>
      {movies.map((movie) => (
        <MovieCard movie={movie} comingSoon={comingSoon} loading={loading} key={movieId(movie)} />
      ))}
    </PosterGrid>
  );
}
