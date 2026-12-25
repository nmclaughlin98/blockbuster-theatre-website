import styles from './PosterGrid.module.css';

export function PosterGrid({ containerRef, children }) {
  return (
    <div className={styles.grid} ref={containerRef}>
      {children}
    </div>
  );
}
