import { Heading } from '../headings';
import styles from './SectionHeader.module.css';

export function SectionHeader({
  title,
  description,
  headingLevel = 1,
  headingVariant = 'sectionHeaderTitle',
  className = '',
  children,
}) {
  const headerClassName = [styles['section-header'], className].filter(Boolean).join(' ');

  return (
    <div className={headerClassName}>
      {description == null
        ? <Heading level={headingLevel} variant={headingVariant}>{title}</Heading>
        : <div className={styles.content}>
          <Heading level={headingLevel} variant={headingVariant}>{title}</Heading>
          <p className={styles.description}>{description}</p>
        </div>}
      {children}
    </div>
  );
}
