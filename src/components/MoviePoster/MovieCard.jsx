import { useState } from 'react';
import { asset } from '../../components';
import { getPosterSrc, getPosterSrcSet } from '../../utils/post-image-utils';
import { useNetworkSpeed } from '../../utils/network-speed-utils';
import { movieSlug } from '../../utils/movie-id-utils';
import { PosterCard } from './PosterCard';
import styles from './MovieCard.module.css';

export function MovieCard({ movie, comingSoon = false, loading }) {
    const fallbackPoster = asset('assets/images/logo/png/logo-full.png');
    const [imageFailed, setImageFailed] = useState(false);
    const isSlowConnection = useNetworkSpeed();

    const hasValidPoster = !imageFailed && movie.poster;
    const posterSrc = getPosterSrc(movie.poster, isSlowConnection) || fallbackPoster;

    return (
        <PosterCard
            variant="movie"
            to={`${comingSoon ? '/coming-soon' : '/movie'}/${encodeURIComponent(movieSlug(movie))}`}
            label={`View details for ${movie.title}`}
        >
                <img
                    className={styles.poster}
                    src={imageFailed ? fallbackPoster : posterSrc}
                    srcSet={hasValidPoster ? getPosterSrcSet(movie.poster, isSlowConnection) : undefined}
                    sizes="(max-width: 480px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    alt={movie.title}
                    loading={loading}
                    onError={() => setImageFailed(true)}
                />
                <div className={styles.overlay}>
                    <div className={styles.overlayText}>{movie.title}</div>
                    <div className={styles.runtime}>{movie.runtime || 0} mins</div>
                </div>
        </PosterCard>
    );
}
