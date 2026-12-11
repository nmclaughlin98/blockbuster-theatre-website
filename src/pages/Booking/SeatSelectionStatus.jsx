import styles from './SeatSelectionStatus.module.css';

export function SeatSelectionStatus({ selectedCount, maxSeats, isMultiRowDragActive = false }) {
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
        !isMultiRowDragActive && seatsComplete && styles['seat-selection-status--complete'],
        !isMultiRowDragActive && seatsOverLimit && styles['seat-selection-status--warning'],
        isMultiRowDragActive && styles['seat-selection-status--drag-active'],
      ].filter(Boolean).join(' ')}
      role="status"
      aria-live="polite"
    >
      {isMultiRowDragActive ? 'Multi-row select active — drag across seats' : selectionStatus}
    </span>
  );
}
