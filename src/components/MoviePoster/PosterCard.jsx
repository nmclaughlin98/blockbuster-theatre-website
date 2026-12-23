import { Link } from 'react-router-dom';
import styles from './MovieCard.module.css';

export function PosterCard({ variant, to, label, children }) {
    const isMovie = variant === 'movie';

    return (
        <div className={isMovie ? styles.posterCardContainer : styles.cardContainer}>
            <Link
                className={`${styles.card} ${isMovie ? styles.posterColumn : 'collection-card'}`}
                to={to}
                aria-label={label}
            >
                {children}
            </Link>
        </div>
    );
}
