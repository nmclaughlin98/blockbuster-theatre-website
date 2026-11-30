import { useEffect } from 'react';
import { MovieGrid } from '../../components/MoviePoster';
import { Layout, SectionHeader } from '../../components';
import { retrieveMovies } from '../../utils/retrieve-movies';
import { ComingSoonSkeleton } from './ComingSoonSkeleton';

export function ComingSoon() {
  const { movies, loading, error } = retrieveMovies();
  useEffect(() => {
    document.title = 'Blockbuster Theatre - Coming Soon';
  }, []);

  const upcoming = movies
    .filter((movie) => movie.visible !== false && movie.isComingSoon === true)
    .sort((a, b) => new Date(a.countdownTarget || a.releaseDate || 0) - new Date(b.countdownTarget || b.releaseDate || 0));

  if (loading) {
    return (
      <Layout current="coming" loading>
        <ComingSoonSkeleton />
      </Layout>
    );
  }

  return (
    <Layout current="coming">
      <section className="movie-poster">
        <SectionHeader
          title="Coming Soon"
          description="Get a sneak peek at the most anticipated big-screen blockbusters arriving soon."
        />
        {error
          ? <p>Coming soon movies are temporarily unavailable.</p>
          : <MovieGrid movies={upcoming} comingSoon />}
      </section>
    </Layout>
  );
}
