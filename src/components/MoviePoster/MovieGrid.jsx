import { MovieCard } from './MovieCard';
import { movieId } from '../../utils/movie-id-utils';
import styles from './MovieGrid.module.css';

export function MovieGrid({ movies, comingSoon = false, containerRef }) {
  if (!movies.length) return <p>{comingSoon ? 'No upcoming movies available.' : 'No movies available for this search.'}</p>;
  return <div className={styles.movieGrid} ref={containerRef}>{movies.map((movie) => <MovieCard movie={movie} comingSoon={comingSoon} key={movieId(movie)} />)}</div>;
}
