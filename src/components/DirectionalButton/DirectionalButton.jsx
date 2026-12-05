import { forwardRef } from 'react';
import { ElementButton } from '../buttons';
import styles from '../buttons/ElementButton.module.css';

function ChevronIcon({ direction }) {
  return (
    <svg
      className={`${styles.directionalIcon} ${direction === 'previous' ? styles.directionalIconPrevious : ''}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m9 18 6-6-6-6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export const DirectionalButton = forwardRef(function DirectionalButton({
  as,
  href,
  to,
  direction = 'next',
  variant,
  className = '',
  iconOnly = false,
  children,
  type,
  ...props
}, ref) {
  const Component = as ?? (href != null || to != null ? 'a' : 'button');
  const normalizedDirection = direction === 'prev' || direction === 'previous'
    ? 'previous'
    : direction === 'next'
      ? 'next'
      : null;
  const componentProps = { ...props };

  if (Component === 'a') {
    if (href !== undefined || to !== undefined) componentProps.href = href ?? to;
  } else if (Component !== 'button') {
    if (href !== undefined) componentProps.href = href;
    if (to !== undefined) componentProps.to = to;
  }

  if (Component === 'button') {
    componentProps.type = type ?? 'button';
  } else if (type !== undefined) {
    componentProps.type = type;
  }

  const requestedVariants = Array.isArray(variant) ? [...variant] : variant ? [variant] : [];
  if (requestedVariants.includes('glass') && !requestedVariants.includes('primary')) {
    requestedVariants.unshift('primary');
  }
  const elementVariants = [
    ...requestedVariants,
    normalizedDirection === 'previous' ? 'previous' : null,
    'directional',
    normalizedDirection === 'previous' ? 'directionalPrevious' : null,
    iconOnly ? 'directionalIconOnly' : null,
  ].filter(Boolean);

  return (
    <ElementButton
      {...componentProps}
      as={Component}
      variant={elementVariants}
      className={className}
      ref={ref}
    >
      {normalizedDirection === 'previous' && <ChevronIcon direction={normalizedDirection} />}
      {children}
      {normalizedDirection === 'next' && <ChevronIcon direction={normalizedDirection} />}
    </ElementButton>
  );
});
