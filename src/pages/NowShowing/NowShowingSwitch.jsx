import { useLayoutEffect, useRef } from 'react';
import { HeroButton } from '../../components';
import styles from './NowShowingSwitch.module.css';

const views = ['movies', 'collections'];

export function NowShowingSwitch({ current, onChange, onPrefetch }) {
  const switchRef = useRef(null);
  const indicatorRef = useRef(null);
  const tabsRef = useRef({});

  useLayoutEffect(() => {
    function updateIndicator() {
      const tab = tabsRef.current[current];
      const indicator = indicatorRef.current;
      if (!tab || !indicator) return;
      indicator.style.width = `${tab.offsetWidth}px`;
      indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
    }

    updateIndicator();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateIndicator);
    if (observer) {
      observer.observe(switchRef.current);
      views.forEach((view) => observer.observe(tabsRef.current[view]));
    }
    window.addEventListener('resize', updateIndicator);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateIndicator);
    };
  }, [current]);

  function handleKeyDown(event) {
    let index = views.indexOf(current);
    if (event.key === 'ArrowRight') index = (index + 1) % views.length;
    else if (event.key === 'ArrowLeft') index = (index + views.length - 1) % views.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = views.length - 1;
    else return;
    event.preventDefault();
    tabsRef.current[views[index]]?.focus();
    onChange(views[index]);
  }

  return (
    <div ref={switchRef} className={styles.switch} role="tablist" aria-label="Now Showing content" onKeyDown={handleKeyDown}>
      <span ref={indicatorRef} className={styles.indicator} aria-hidden="true" />
      {views.map((view) => (
        <HeroButton
          key={view}
          ref={(element) => { tabsRef.current[view] = element; }}
          variant="nowShowingSwitch"
          type="button"
          id={`now-showing-tab-${view}`}
          role="tab"
          aria-selected={current === view}
          aria-controls={`now-showing-panel-${view}`}
          tabIndex={current === view ? 0 : -1}
          onMouseEnter={() => onPrefetch(view)}
          onFocus={() => onPrefetch(view)}
          onClick={() => onChange(view)}
        >
          {view === 'movies' ? 'Now Showing' : 'Collections'}
        </HeroButton>
      ))}
    </div>
  );
}
