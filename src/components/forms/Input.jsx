import { forwardRef } from 'react';
import styles from './Input.module.css';

function getVariantClasses(variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]);
}

// Origin: text, email, telephone, password, checkbox, and search inputs across src/pages.
export const Input = forwardRef(function Input({
  type = 'text',
  variant,
  className = '',
  ...props
}, ref) {
  const fieldTypes = ['text', 'email', 'tel'];
  const fieldClass = fieldTypes.includes(type) ? styles.input : '';

  return (
    <input
      ref={ref}
      type={type}
      className={[fieldClass ? fieldClass : null, ...getVariantClasses(variant), className].filter(Boolean).join(' ')}
      {...props}
    />
  );
});

Input.displayName = 'Input';
