import { ElementButton } from '../../components';
import styles from './NowShowingSwitch.module.css';

export function NowShowingSwitch({ current, onChange }) {
  return (
    <div
      className={styles.switch}
      data-current={current}
      role="group"
      aria-label="Now Showing content"
    >
      <ElementButton
        variant="nowShowingSwitch"
        type="button"
        aria-pressed={current === 'movies'}
        onClick={() => onChange('movies')}
      >
        Now Showing
      </ElementButton>
      <ElementButton
        variant="nowShowingSwitch"
        type="button"
        aria-pressed={current === 'collections'}
        onClick={() => onChange('collections')}
      >
        Collections
      </ElementButton>
    </div>
  );
}
