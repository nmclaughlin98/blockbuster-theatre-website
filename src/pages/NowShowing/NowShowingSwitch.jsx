import { HeroButton } from '../../components';
import styles from './NowShowingSwitch.module.css';

export function NowShowingSwitch({ current, onChange }) {
  return (
    <div
      className={styles.switch}
      data-current={current}
      role="group"
      aria-label="Now Showing content"
    >
      <HeroButton
        variant="nowShowingSwitch"
        type="button"
        aria-pressed={current === 'movies'}
        onClick={() => onChange('movies')}
      >
        Now Showing
      </HeroButton>
      <HeroButton
        variant="nowShowingSwitch"
        type="button"
        aria-pressed={current === 'collections'}
        onClick={() => onChange('collections')}
      >
        Collections
      </HeroButton>
    </div>
  );
}
