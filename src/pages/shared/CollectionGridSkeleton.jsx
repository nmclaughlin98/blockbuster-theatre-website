import { SkeletonBlock } from '../../components/SkeletonBlock/SkeletonBlock';
import { PosterGrid } from '../../components/MoviePoster/PosterGrid';
import styles from './PageSkeletons.module.css';

export function CollectionGridSkeleton({ count = 7 }) {
  return (
    <PosterGrid>
      {Array.from({ length: count }, (_, index) => (
        <article className={styles.collectionCard} key={index}>
          <SkeletonBlock className={styles.collectionArtwork} />
          <div className={styles.collectionCardContent}>
            <SkeletonBlock className={styles.collectionTitle} />
            <SkeletonBlock className={styles.collectionDescription} />
            <SkeletonBlock className={`${styles.collectionDescription} ${styles.collectionDescriptionShort}`} />
          </div>
        </article>
      ))}
    </PosterGrid>
  );
}
