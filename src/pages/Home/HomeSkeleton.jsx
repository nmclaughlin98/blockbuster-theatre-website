import styles from './HomeSkeleton.module.css';

const SKELETON_MOVIE_COUNT = 7;

function SkeletonMovieSection({ title }) {
  return (
    <section className={styles.section} aria-hidden="true">
      <div className={styles.sectionHeader}>
        <span className={`${styles.skeleton} ${styles.heading}`} />
        <span className={`${styles.skeleton} ${styles.link}`} />
      </div>
      <div className={styles.movies}>
        {Array.from({ length: SKELETON_MOVIE_COUNT }, (_, index) => (
          <span className={`${styles.skeleton} ${styles.poster}`} key={`${title}-${index}`} />
        ))}
      </div>
    </section>
  );
}

export function HomeSkeleton() {
  return (
    <div className={`${styles.page} home-skeleton-page`} role="status" aria-label="Loading home page" aria-busy="true">
      <div className="home-skeleton-hero" aria-hidden="true">
        <div className="home-skeleton-hero-caption">
          <span className={`${styles.skeleton} home-skeleton-title`} />
          <span className={`${styles.skeleton} home-skeleton-tagline`} />
          <div className="home-skeleton-hero-actions">
            <span className={`${styles.skeleton} home-skeleton-action`} />
            <span className={`${styles.skeleton} home-skeleton-action home-skeleton-action-secondary`} />
            <span className={`${styles.skeleton} home-skeleton-action home-skeleton-action-short`} />
          </div>
        </div>
      </div>
      <SkeletonMovieSection title="what's on" />
      <SkeletonMovieSection title="top picks" />
    </div>
  );
}
