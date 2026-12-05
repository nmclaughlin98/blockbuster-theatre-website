import styles from './Heading.module.css';

function joinClasses(...classNames) {
  return classNames.filter(Boolean).join(' ');
}

function getVariantClasses(variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]);
}

// Origin: shared h1/h2 styles from src/styles/main.css and page-specific heading variants.
export function Heading({
  level = 1,
  variant,
  className = '',
  children,
  ...props
}) {
  const Tag = level === 2 ? 'h2' : 'h1';
  const baseClass = level === 2 ? styles.h2 : styles.h1;

  return (
    <Tag
      className={joinClasses(baseClass, ...getVariantClasses(variant), className)}
      {...props}
    >
      {children}
    </Tag>
  );
}
