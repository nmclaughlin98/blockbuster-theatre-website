import { Heading } from './Heading';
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
  const titleClassName = [styles.heading, ...getVariantClasses(headingVariant)].join(' ');
  const titleContent = (
    <>
      <span className={styles.accent} aria-hidden="true" />
      <span className={styles.titleText}>{title}</span>
    </>
  );

  return (
    <div className={headerClassName}>
      {description == null
        ? <Heading level={headingLevel} variant={headingVariant} className={titleClassName}>{titleContent}</Heading>
        : <div className={styles.content}>
          <Heading level={headingLevel} variant={headingVariant} className={titleClassName}>{titleContent}</Heading>
          <p className={styles.description}>{description}</p>
        </div>}
      {children}
    </div>
  );
}
