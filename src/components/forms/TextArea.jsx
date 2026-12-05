import styles from './FormElements.module.css';

function joinClasses(...classNames) {
  return classNames.filter(Boolean).join(' ');
}

function getVariantClasses(variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]);
}

// Origin: the contact message field in src/pages/About/About.jsx.
export function TextArea({ variant, className = '', ...props }) {
  return (
    <textarea
      className={joinClasses(styles.textarea, ...getVariantClasses(variant), className)}
      {...props}
    />
  );
}
