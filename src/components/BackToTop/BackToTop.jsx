import { useEffect, useState } from 'react';
import { HeroButton } from '../HeroButtons/HeroButton';

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 350);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <HeroButton
      variant={visible ? ['backToTop', 'backToTopVisible'] : 'backToTop'}
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
    >
      <svg viewBox="0 0 24 24"><polyline points="18 15 12 9 6 15" /></svg>
    </HeroButton>
  );
}
