import styles from './TicketTypeCard.module.css';
import { ElementButton } from '../../../components/buttons';

export function TicketTypeCard({
  id,
  title,
  price,
  currencySymbol = '£',
  description,
  quantity,
  min = 0,
  max,
  onIncrement,
  onDecrement,
}) {
  const formattedPrice = new Intl.NumberFormat('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price);
  const [wholePrice, pence = '00'] = formattedPrice.split('.');

  return (
    <article className={styles.card}>
      <div className={styles.info}>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.metadata}>
          <span className={styles.description}>{description}</span>
        </p>
        <p className={styles.price}>
          <strong className={styles.priceAmount}>
            <span className={styles.priceSymbol}>{currencySymbol}</span>
            <span className={styles.priceWhole}>{wholePrice}</span>
            <span className={styles.priceFraction}>.{pence}</span>
          </strong>
        </p>
      </div>
      <div className={styles.stepper} role="group" aria-label={`${title} ticket quantity`}>
        <ElementButton
          variant="ticketStepper"
          type="button"
          aria-label={`Decrease ${title} tickets`}
          disabled={quantity <= min}
          onClick={() => onDecrement(id)}
        >
          −
        </ElementButton>
        <span className={styles.quantity} aria-live="polite">{quantity}</span>
        <ElementButton
          variant="ticketStepper"
          type="button"
          aria-label={`Increase ${title} tickets`}
          disabled={max != null && quantity >= max}
          onClick={() => onIncrement(id)}
        >
          +
        </ElementButton>
      </div>
    </article>
  );
}
