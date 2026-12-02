import { SkeletonBlock } from '../../components/SkeletonBlock/SkeletonBlock';
import gridStyles from '../../components/MoviePoster/MovieGrid.module.css';
import styles from './PageSkeletons.module.css';

export function MovieGridSkeleton({ count = 7 }) {
  return (
    <div className={gridStyles.movieGrid} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <SkeletonBlock className={styles.poster} key={index} />
      ))}
    </div>
  );
}
