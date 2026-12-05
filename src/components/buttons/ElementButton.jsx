import { forwardRef } from 'react';
import styles from './ElementButton.module.css';

function joinClasses(...classNames) {
  return classNames.filter(Boolean).join(' ');
}

function getVariantClasses(variant) {
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]);
}

// Origin: native button and button-link patterns in src/styles/main.css and page styles.
export const ElementButton = forwardRef(function ElementButton({
  as: Component = 'button',
  variant,
  className = '',
  type = 'button',
  children,
  ...props
}, ref) {
  const componentProps = Component === 'button' ? { type } : {};

  return (
    <Component
      ref={ref}
      {...componentProps}
      className={joinClasses(styles.button, ...getVariantClasses(variant), className)}
      {...props}
    >
      {children}
    </Component>
  );
});

ElementButton.displayName = 'ElementButton';
