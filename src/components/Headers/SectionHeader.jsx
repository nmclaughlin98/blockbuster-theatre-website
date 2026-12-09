import { Heading } from '../headings';
import styles from './SectionHeader.module.css';

function getVariantClasses(variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]).filter(Boolean);
}

export function SectionHeader({
  title,
  description,
  headingLevel = 1,
  headingVariant = 'sectionHeaderTitle',
  className = '',
  children,
}) {
  const headerClassName = [styles['section-header'], className].filter(Boolean).join(' ');
  const titleClassName = [styles.title, ...getVariantClasses(headingVariant)].join(' ');

  return (
    <div className={headerClassName}>
      {description == null
        ? <Heading level={headingLevel} variant={headingVariant} className={titleClassName}>{title}</Heading>
        : <div className={styles.content}>
          <Heading level={headingLevel} variant={headingVariant} className={titleClassName}>{title}</Heading>
          <p className={styles.description}>{description}</p>
        </div>}
      {children}
    </div>
  );
}
