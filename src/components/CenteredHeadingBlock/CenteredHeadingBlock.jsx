import { Heading } from '../headings';
import styles from './CenteredHeadingBlock.module.css';

export function CenteredHeadingBlock({ title, description, descriptionId, className = '' }) {
  const headerClassName = [styles.banner, className].filter(Boolean).join(' ');

  return (
    <section className={headerClassName}>
      <Heading level={1} variant="centeredBannerTitle">{title}</Heading>
      {description != null && (
        <p className={styles.description} id={descriptionId}>{description}</p>
      )}
    </section>
  );
}
