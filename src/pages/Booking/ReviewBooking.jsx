import { useRef, useState } from 'react';
import { useConfig } from '../../context/ConfigContext';
import {
  createBooking,
  createGuestBookingPayload,
  getBookedSeats,
  sortSeatIds,
} from '../../api/booking-api';
import { HeroButton } from '../../components';
import { BookingLoader, BookingStepHeader } from './BookingStepComponents';
import styles from './ReviewBooking.module.css';

function formatScreeningDate(date) {
  const parsedDate = new Date(`${date}T00:00:00Z`);
  const formattedDate = !Number.isNaN(parsedDate.getTime())
    && parsedDate.toISOString().slice(0, 10) === date
    ? new Intl.DateTimeFormat('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(parsedDate).replace(',', '').replace(/^Thu(?=\s)/, 'Thur')
    : date;

  return `${formattedDate}`;
}

export function ReviewBooking({
  initialData, onBack, onNext, onSeatConflict, onTicketIssue, onToast, skipGuestInfo = false,
}) {
  const { config } = useConfig();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState('');
  const submittingRef = useRef(false);
  const showtime = initialData.showtime;
  const customer = initialData.customer;
  const seats = sortSeatIds(initialData.seats);
  const tickets = Object.entries(initialData.tickets || {})
    .filter(([, quantity]) => quantity > 0)
    .map(([tierId, quantity]) => ({ tierId, quantity }));

  async function confirmBooking() {
    if (submittingRef.current) return;

    if (!initialData.quote || !initialData.selection) {
      onTicketIssue('Your ticket choices must be validated before proceeding.');
      return;
    }
    if (!showtime?.showtimeId || !showtime.date) {
      onTicketIssue('Please choose the screening again before completing your booking.');
      return;
    }
    if (!seats.length) {
      onSeatConflict('Select at least one seat before confirming your booking.');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmissionStatus('Checking seat availability...');

    try {
      let bookedSeats;
      try {
        bookedSeats = await getBookedSeats(showtime.showtimeId, showtime.date);
      } catch (error) {
        onSeatConflict(error.message || 'Seat availability could not be verified. Please try again.');
        return;
      }
      if (seats.some((seat) => bookedSeats.includes(seat))) {
        onSeatConflict('Seat availability changed. Please choose your seats again.');
        return;
      }

      setSubmissionStatus('Confirming booking...');
      const payload = createGuestBookingPayload({
        showtimeId: showtime.showtimeId,
        date: showtime.date,
        seats,
        email: customer.email,
        customerName: `${customer.firstName} ${customer.surname}`,
        tickets,
        maxTickets: config.maxTickets || 10,
        ...(initialData.selection.type === 'offer'
          ? { offerId: initialData.selection.offerId }
          : {}),
      });
      const details = await createBooking(payload);
      if (details.showtimeId !== showtime.showtimeId || details.date !== showtime.date) {
        throw new Error('The booking service returned a confirmation for a different screening. Please contact support.');
      }
      onNext(details);
    } catch (error) {
      if (error.status === 409) {
        onSeatConflict('Those seats were just booked by someone else. Availability has been refreshed; please choose again.');
      } else if (error.status === 400) {
        onToast(error.message || 'Please check the booking details and try again.');
      } else if (error.status === 404) {
        onToast('The selected movie, offer, or screening could not be found. Please choose another screening.');
      } else if (error.status >= 500 || !error.status) {
        console.error(error);
        onToast('We could not reach the booking service. Your booking was not confirmed. Please retry or contact support.');
      } else {
        onToast(`Could not complete your booking: ${error.message}`);
      }
      console.error(error);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
      setSubmissionStatus('');
    }
  }

  return (
    <fieldset className="active" data-step="3">
      <BookingStepHeader
        title="Review Your Booking"
        description="Review the details below to reserve your seats."
        currentStep={3}
        skipGuestInfo={skipGuestInfo}
      />
      <div className={styles.reviewSummary}>
        <div className={styles.reviewBookingDetails}>
          <h3 className={styles.reviewSectionHeading}>Booking Details</h3>
          <div className={styles.reviewBookingGrid}>
            <div className={styles.reviewDetailItem}><span>Film</span><strong>{initialData.selection?.title || 'Selected film'}</strong></div>
            <div className={styles.reviewDetailItem}><span>Screen</span><strong>Screen {showtime?.screen || ''}</strong></div>
            <div className={styles.reviewDetailItem}><span>Showtime</span><strong>{formatScreeningDate(showtime?.date || initialData.date, showtime?.time || '')}</strong></div>
            <div className={styles.reviewDetailItem}><span>Time</span><strong>{showtime?.time || ''}</strong></div>
            <div className={styles.reviewDetailItem}><span>Seat{seats.length === 1 ? '' : 's'}</span><strong>{seats.join(', ')}</strong></div>
            <div className={styles.reviewDetailItem}><span>Tickets</span><strong>{seats.length} Ticket{seats.length === 1 ? '' : 's'}</strong></div>
          </div>
        </div>
        <div>
          <h3 className={styles.reviewSectionHeading}>Guest Details</h3>
          <div className={styles.reviewGuestDetails}>
            <div className={styles.reviewDetailItem}><span>Guest Name</span><strong>{customer.firstName} {customer.surname}</strong></div>
            <div className={styles.reviewDetailItem}><span>Email</span><strong>{customer.email}</strong></div>
          </div>
        </div>
        <div className={`${styles.reviewDetailItem} ${styles.reviewTotal}`}>
          <span>Total</span><strong>{new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(initialData.quote?.total || 0)}</strong>
        </div>
      </div>
      {isSubmitting && <BookingLoader>{submissionStatus}</BookingLoader>}
      <div className="form-actions">
        <HeroButton variant={['primary', 'bookingAction']} direction="previous" onClick={onBack} disabled={isSubmitting}>
          Back
        </HeroButton>
        <HeroButton
          variant={['primary', 'bookingAction']}
          direction="next"
          onClick={confirmBooking}
          disabled={isSubmitting}
          aria-live="polite"
        >
          {isSubmitting ? 'Confirming booking...' : 'Confirm booking'}
        </HeroButton>
      </div>
    </fieldset>
  );
}
