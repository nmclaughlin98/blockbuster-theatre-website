import { Heading } from '../headings';
import styles from './AuthCard.module.css';

export function AuthCard({ headingId, title, description, children }) {
  return (
    <section className={styles.page} aria-labelledby={headingId}>
      <div className={styles.card}>
        <Heading level={1} variant="authTitle" id={headingId}>{title}</Heading>
        <p className={styles.description}>{description}</p>
        {children}
      </div>
    </section>
  );
}
