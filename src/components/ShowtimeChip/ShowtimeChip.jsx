import { Link } from 'react-router-dom';
import { HeroButton } from '../HeroButtons/HeroButton';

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
      <HeroButton as={Link} variant={variant} className={className} to={href} title={title}>
        {content}
        {children}
      </HeroButton>
    );
  }

  return (
    <HeroButton
      variant={variant}
      className={className}
      type="button"
      aria-pressed={active}
      onClick={onClick}
      title={title}
    >
      {content}
      {children}
    </HeroButton>
  );
}
