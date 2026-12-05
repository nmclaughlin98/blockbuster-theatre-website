import styles from './FormElements.module.css';

function joinClasses(...classNames) {
  return classNames.filter(Boolean).join(' ');
}

function getVariantClasses(variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]);
}

// Origin: native select controls in src/pages/NowShowing/NowShowing.jsx and Booking.
export function Select({ variant, className = '', children, ...props }) {
  return (
    <select
      className={joinClasses(styles.select, ...getVariantClasses(variant), className)}
      {...props}
    >
      {children}
    </select>
  );
}
