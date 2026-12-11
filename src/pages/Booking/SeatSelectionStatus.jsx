import styles from './SeatSelectionStatus.module.css';

export function SeatSelectionStatus({ selectedCount, maxSeats }) {
  const seatsRemaining = Math.max(maxSeats - selectedCount, 0);
  const seatsComplete = maxSeats > 0 && selectedCount === maxSeats;
  const seatsOverLimit = selectedCount > maxSeats;
  const selectionStatus = maxSeats === 0
    ? 'Choose ticket quantities before selecting seats.'
    : seatsOverLimit
      ? `Remove ${selectedCount - maxSeats} seat${selectedCount - maxSeats === 1 ? '' : 's'} to continue.`
      : seatsComplete
        ? `✓ ${selectedCount} of ${maxSeats} seat${maxSeats === 1 ? '' : 's'} selected`
        : `Please select ${seatsRemaining} more seat${seatsRemaining === 1 ? '' : 's'}`;

  return (
    <span
      className={[
        styles['seat-selection-status'],
        seatsComplete && styles['seat-selection-status--complete'],
        seatsOverLimit && styles['seat-selection-status--warning'],
      ].filter(Boolean).join(' ')}
      role="status"
      aria-live="polite"
    >
      {selectionStatus}
    </span>
  );
}
