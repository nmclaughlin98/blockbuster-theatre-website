import styles from './Form.module.css';

function getVariantClasses(variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]);
}

// Origin: native forms in src/pages/About/About.jsx, src/pages/Login/Login.jsx,
// src/pages/Login/Signup.jsx, and src/pages/Booking/BookingPage.jsx.
export function Form({ variant, className = '', children, ...props }) {
  return (
    <form className={[styles.form ? styles.form : null, ...getVariantClasses(variant), className].filter(Boolean).join(' ')} {...props}>
      {children}
    </form>
  );
}
