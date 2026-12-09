import { forwardRef } from 'react';
import styles from './HeroButton.module.css';
import variantStyles from '../buttons/ElementButton.module.css';

function getVariantClasses(variants) {
  return variants.map((name) => styles[name] || variantStyles[name]).filter(Boolean);
}

function DirectionalIcon({ direction }) {
  const className = [
    variantStyles.directionalIcon,
    direction === 'previous' && variantStyles.directionalIconPrevious,
  ].filter(Boolean).join(' ');

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m9 18 6-6-6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Origin: native button and button-link patterns in src/styles/main.css and page styles.
export const HeroButton = forwardRef(function HeroButton({
  as: Component = 'button',
  variant,
  className = '',
  type = 'button',
  shape,
  fullWidth = false,
  leftIcon,
  rightIcon,
  direction,
  iconOnly = false,
  children,
  ...props
}, ref) {
  const variants = (Array.isArray(variant) ? variant : variant ? [variant] : []).filter(Boolean);
  const normalizedDirection = direction === 'prev' || direction === 'previous'
    ? 'previous'
    : direction === 'next'
      ? 'next'
      : null;

  if (normalizedDirection && variants.includes('glass') && !variants.includes('primary')) {
    variants.unshift('primary');
  }

  if (normalizedDirection) {
    variants.push(
      normalizedDirection === 'previous' ? 'previous' : null,
      'directional',
      normalizedDirection === 'previous' ? 'directionalPrevious' : null,
      iconOnly ? 'directionalIconOnly' : null,
    );
  }

  const componentProps = Component === 'button' ? { type } : {};
  const isCta = variants.some((name) => ['primary', 'secondary', 'glass'].includes(name));
  const shapeClass = shape ? styles[`shape-${shape}`] : null;

  return (
    <Component
      ref={ref}
      {...componentProps}
      className={[
        styles.button,
        isCta && styles.cta,
        shapeClass,
        fullWidth && styles.fullWidth,
        ...getVariantClasses(variants),
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {normalizedDirection === 'previous' && <DirectionalIcon direction={normalizedDirection} />}
      {leftIcon && <span className={styles.icon}>{leftIcon}</span>}
      {children}
      {rightIcon && <span className={styles.icon}>{rightIcon}</span>}
      {normalizedDirection === 'next' && <DirectionalIcon direction={normalizedDirection} />}
    </Component>
  );
});

HeroButton.displayName = 'HeroButton';