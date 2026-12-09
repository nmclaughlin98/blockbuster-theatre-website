import styles from './TextArea.module.css';

function getVariantClasses(variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]);
}

// Origin: the contact message field in src/pages/About/About.jsx.
export function TextArea({ variant, className = '', ...props }) {
  return (
    <textarea
      className={[styles.textarea ? styles.textarea : null, ...getVariantClasses(variant), className].filter(Boolean).join(' ')}
      {...props}
    />
  );
}
