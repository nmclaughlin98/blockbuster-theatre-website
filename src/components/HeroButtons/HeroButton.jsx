import { forwardRef } from 'react';
import styles from './HeroButton.module.css';

function getVariantClasses(variant) {
  if (!variant) return [];
  const variants = Array.isArray(variant) ? variant : [variant];
  return variants.map((name) => styles[name]).filter(Boolean);
}

// Origin: native button and button-link patterns in src/styles/main.css and page styles.
export const HeroButton = forwardRef(function HeroButton({
  as: Component = 'button',
  variant,
  className = '',
  type = 'button',
  leftIcon,
  rightIcon,
  children,
  ...props
}, ref) {
  const componentProps = Component === 'button' ? { type } : {};

  return (
    <Component
      ref={ref}
      {...componentProps}
      className={[styles.button, ...getVariantClasses(variant), className]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {leftIcon && <span className={styles.icon}>{leftIcon}</span>}
      {children}
      {rightIcon && <span className={styles.icon}>{rightIcon}</span>}
    </Component>
  );
});

HeroButton.displayName = 'HeroButton';