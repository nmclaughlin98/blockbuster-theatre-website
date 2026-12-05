import styles from './FormElements.module.css';

function joinClasses(...classNames) {
  return classNames.filter(Boolean).join(' ');
}

function getVariantClasses(variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]);
}

// Origin: native forms in src/pages/About/About.jsx, src/pages/Login/Login.jsx,
// src/pages/Login/Signup.jsx, and src/pages/Booking/BookingPage.jsx.
export function Form({ variant, className = '', children, ...props }) {
  return (
    <form className={joinClasses(...getVariantClasses(variant), className)} {...props}>
      {children}
    </form>
  );
}
