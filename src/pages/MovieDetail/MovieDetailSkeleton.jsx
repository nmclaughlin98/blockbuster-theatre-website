import { SkeletonBlock } from '../../components/SkeletonBlock/SkeletonBlock';
import { Heading } from '../../components/headings';
import styles from '../shared/PageSkeletons.module.css';

export function MovieDetailSkeleton({ comingSoon }) {
  return (
    <div role="status" aria-label="Loading movie details" aria-busy="true">
      <section className="movie-still" aria-hidden="true">
        <SkeletonBlock className={`still ${styles.detailHeroArtwork}`} />
        <div className="movie-detail-caption">
          <Heading level={1}><SkeletonBlock className={styles.detailTitle} /></Heading>
          <div className={`rating-container ${styles.ratingPlaceholder}`}>
            <SkeletonBlock className={styles.ratingBadge} />
            <SkeletonBlock className={styles.runtimePlaceholder} />
          </div>
          <div className="movie-detail-meta">
            <p><SkeletonBlock className={`${styles.detailMetadataLine} ${styles.detailMetadataDirector}`} /></p>
            <p><SkeletonBlock className={`${styles.detailMetadataLine} ${styles.detailMetadataCast}`} /></p>
            <p><SkeletonBlock className={`${styles.detailMetadataLine} ${styles.detailMetadataRelease}`} /></p>
          </div>
        </div>
      </section>
      <section className="movie-page" aria-hidden="true">
        <div className="col-no-border col-2-3">
          <Heading level={2}><SkeletonBlock className={styles.detailSubheading} /></Heading>
          <div id="movie-synopsis" className={styles.synopsisLines}>
            <SkeletonBlock className={styles.synopsisLine} />
            <SkeletonBlock className={`${styles.synopsisLine} ${styles.synopsisLineShort}`} />
          </div>
          <div className="move-trailer">
            <SkeletonBlock className="trailer-media" />
          </div>
        </div>
        {comingSoon ? (
          <aside className="col col-1-3">
            <Heading level={1}><SkeletonBlock className={styles.asideHeading} /></Heading>
            <div className="countdown-timer detail-countdown">
              {Array.from({ length: 4 }, (_, index) => (
                <span className="countdown-unit" key={index}>
                  <SkeletonBlock className={`${styles.countdownValue} countdown-value`} />
                  <SkeletonBlock className={`${styles.countdownLabel} countdown-label`} />
                </span>
              ))}
            </div>
          </aside>
        ) : (
          <aside className="col col-1-3 showtimes-schedule">
            <Heading level={1}><SkeletonBlock className={styles.asideHeading} /></Heading>
            {Array.from({ length: 3 }, (_, dayIndex) => (
              <div className="showtime-day" key={dayIndex}>
                <Heading level={2} variant="movieDetailScheduleDay"><SkeletonBlock className={styles.dayLabel} /></Heading>
                <div className="show-time-list">
                  {Array.from({ length: 4 }, (_, timeIndex) => (
                    <SkeletonBlock
                      className={`showtime-chip detail-showtime-chip ${styles.showtimeChip}`}
                      key={timeIndex}
                    />
                  ))}
                </div>
              </div>
            ))}
            <SkeletonBlock className={styles.bookNow} />
          </aside>
        )}
      </section>
    </div>
  );
}
