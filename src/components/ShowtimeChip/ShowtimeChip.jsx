import { Link } from 'react-router-dom';
import { ElementButton } from '../buttons';

export function ShowtimeChip({
  time,
  screen,
  className,
  active = false,
  onClick,
  href,
  title,
  children,
}) {
  const variant = active ? ['showtimeChip', 'showtimeChipActive'] : 'showtimeChip';
  const content = (
    <>
      <span className="time-chip-time">{time}</span>
      <span className="time-chip-screen">Screen {screen}</span>
    </>
  );

  if (href) {
    return (
      <ElementButton as={Link} variant={variant} className={className} to={href} title={title}>
        {content}
        {children}
      </ElementButton>
    );
  }

  return (
    <ElementButton
      variant={variant}
      className={className}
      type="button"
      aria-pressed={active}
      onClick={onClick}
      title={title}
    >
      {content}
      {children}
    </ElementButton>
  );
}
