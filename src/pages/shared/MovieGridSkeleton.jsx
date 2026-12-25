import { SkeletonBlock } from '../../components/SkeletonBlock/SkeletonBlock';
import { PosterGrid } from '../../components/MoviePoster/PosterGrid';
import styles from './PageSkeletons.module.css';

export function MovieGridSkeleton({ count = 7 }) {
  return (
    <PosterGrid>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonBlock className={styles.poster} key={index} />
      ))}
    </PosterGrid>
  );
}
