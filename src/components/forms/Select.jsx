import styles from './Select.module.css';

function getVariantClasses(variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]);
}

// Origin: native select controls in src/pages/NowShowing/NowShowing.jsx and Booking.
export function Select({ variant, className = '', children, ...props }) {
  return (
    <select
      data-tap-target
      className={[styles.select ? styles.select : null, ...getVariantClasses(variant), className].filter(Boolean).join(' ')}
      {...props}
    >
      {children}
    </select>
  );
}
