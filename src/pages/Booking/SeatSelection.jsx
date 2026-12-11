import { useEffect, useRef, useState } from 'react';
import { asset, HeroButton } from '../../components';
import { getBookedSeatDetails, sortSeatIds } from '../../api/booking-api';
import { BookingLoader, StepActions, StepHeader } from './BookingStepComponents';
import { SeatSelectionStatus } from './SeatSelectionStatus';
import styles from './SeatSelection.module.css';

const accessibleSeats = new Set(['A1', 'A5', 'A6', 'A10']);
const touchHoldDelay = 250;
const touchMoveThreshold = 10;

function preventSeatSelectionScroll(event) {
  if (event.deltaY !== 0) {
    event.preventDefault();
  }
}

function preventTouchDragScroll(event) {
  if (event.touches.length === 1 && event.cancelable) event.preventDefault();
}

function lockSeatSelectionScroll(pointerType) {
  if (pointerType === 'touch') {
    // touch-action is fixed at pointer-down, so an active hold must cancel touchmove instead.
    window.addEventListener('touchmove', preventTouchDragScroll, { passive: false });
  } else {
    window.addEventListener('wheel', preventSeatSelectionScroll, { passive: false });
    document.documentElement.classList.add('seat-selection-dragging');
  }
}

function unlockSeatSelectionScroll() {
  window.removeEventListener('wheel', preventSeatSelectionScroll);
  window.removeEventListener('touchmove', preventTouchDragScroll);
  document.documentElement.classList.remove('seat-selection-dragging');
}

export function SeatSelection({ initialData, onBack, onNext, onToast }) {
  const [selectedSeats, setSelectedSeats] = useState(() => sortSeatIds(initialData.seats || []));
  const [hoveredSeat, setHoveredSeat] = useState(null);
  const selectedSeatsRef = useRef(selectedSeats);
  const seatGridRef = useRef(null);
  const seatDragRef = useRef(null);
  const suppressSeatClickRef = useRef(false);
  const [refresh, setRefresh] = useState(0);
  const [bookedSeatState, setBookedSeatState] = useState({
    requestKey: '', bookedSeats: [], myBookedSeats: [], loading: false, error: null,
  });

  const showtime = initialData.showtime;
  const date = showtime?.date || initialData.date;
  const showtimeId = showtime?.showtimeId;
  const requestKey = showtimeId && date
    ? JSON.stringify([showtimeId, date, refresh])
    : '';
  const bookedSeats = bookedSeatState.requestKey === requestKey
    ? bookedSeatState.bookedSeats
    : [];
  const myBookedSeats = bookedSeatState.requestKey === requestKey
    ? bookedSeatState.myBookedSeats
    : [];
  const bookedSeatsLoading = Boolean(requestKey && (
    bookedSeatState.requestKey !== requestKey || bookedSeatState.loading
  ));
  const bookedSeatsError = bookedSeatState.requestKey === requestKey
    ? bookedSeatState.error
    : null;
  const maxSeats = Object.values(initialData.tickets || {})
    .reduce((total, count) => total + count, 0);
  useEffect(() => {
    function cancelPendingHoldOnScroll() {
      const drag = seatDragRef.current;
      if (drag?.pointerType !== 'touch' || drag.active) return;
      clearTimeout(drag.timer);
      seatDragRef.current = null;
      suppressSeatClickRef.current = true;
    }

    window.addEventListener('scroll', cancelPendingHoldOnScroll, true);
    return () => {
      window.removeEventListener('scroll', cancelPendingHoldOnScroll, true);
      if (seatDragRef.current?.timer) clearTimeout(seatDragRef.current.timer);
      seatDragRef.current = null;
      unlockSeatSelectionScroll();
    };
  }, []);

  useEffect(() => {
    if (!requestKey) return undefined;

    const controller = new AbortController();
    getBookedSeatDetails(showtimeId, date, controller.signal)
      .then(({ bookedSeats: items, myBookedSeats: mine }) => {
        if (!controller.signal.aborted) {
          setBookedSeatState({
            requestKey, bookedSeats: items, myBookedSeats: mine, loading: false, error: null,
          });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setBookedSeatState({
            requestKey, bookedSeats: [], myBookedSeats: [], loading: false, error: error.message,
          });
        }
      });

    return () => controller.abort();
  }, [requestKey, showtimeId, date]);

  function updateSeatTooltip(seatId, x, y) {
    const offset = 12;
    const tooltipWidth = 84;
    const tooltipHeight = 40;
    const left = x + offset + tooltipWidth < window.innerWidth - 8
      ? x + offset
      : x - offset - tooltipWidth;
    const top = y + offset + tooltipHeight < window.innerHeight - 8
      ? y + offset
      : y - offset - tooltipHeight;

    setHoveredSeat({ seatId, left: Math.max(8, left), top: Math.max(8, top) });
  }

  function handleSeatPointer(seatId, event) {
    if (event.pointerType !== 'mouse') return;
    if (seatDragRef.current?.pointerId === event.pointerId) {
      setHoveredSeat(null);
      return;
    }
    if (event.target.closest('.seat-spacer')) {
      setHoveredSeat(null);
      return;
    }

    updateSeatTooltip(seatId, event.clientX, event.clientY);
  }

  function setSeatSelected(seatId, shouldSelect) {
    if (bookedSeats.includes(seatId) || bookedSeatsLoading || bookedSeatsError) return false;

    const currentSeats = selectedSeatsRef.current;
    const isSelected = currentSeats.includes(seatId);
    if (isSelected === shouldSelect) return true;
    if (shouldSelect && currentSeats.length >= maxSeats) return false;

    const nextSeats = shouldSelect
      ? sortSeatIds([...currentSeats, seatId])
      : currentSeats.filter((seat) => seat !== seatId);
    selectedSeatsRef.current = nextSeats;
    setSelectedSeats(nextSeats);
    return true;
  }

  function toggleSeat(seatId) {
    const shouldSelect = !selectedSeatsRef.current.includes(seatId);
    if (!setSeatSelected(seatId, shouldSelect) && shouldSelect
      && selectedSeatsRef.current.length >= maxSeats) {
      onToast('Maximum number of seats selected.');
    }
  }

  function activateSeatDrag(drag) {
    if (seatDragRef.current !== drag) return;
    if (drag.timer) clearTimeout(drag.timer);
    drag.timer = null;
    drag.active = true;
    drag.shouldSelect = !selectedSeatsRef.current.includes(drag.seatId);
    suppressSeatClickRef.current = true;
    setHoveredSeat(null);
    lockSeatSelectionScroll(drag.pointerType);

    if (!setSeatSelected(drag.seatId, drag.shouldSelect) && drag.shouldSelect
      && selectedSeatsRef.current.length >= maxSeats) {
      onToast('Maximum number of seats selected.');
      drag.limitNotified = true;
    }
  }

  function startSeatDrag(seatId, event) {
    if (!event.isPrimary || event.button !== 0 || !['mouse', 'pen', 'touch'].includes(event.pointerType)) return;
    if (seatDragRef.current) return;
    suppressSeatClickRef.current = false;
    const drag = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      seatId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      active: false,
      timer: null,
      shouldSelect: false,
      visitedSeats: new Set([seatId]),
      limitNotified: false,
    };
    seatDragRef.current = drag;
    if (event.pointerType === 'touch') {
      drag.timer = setTimeout(() => activateSeatDrag(drag), touchHoldDelay);
    } else {
      event.currentTarget.setPointerCapture(event.pointerId);
      activateSeatDrag(drag);
    }
  }

  function continueSeatDrag(event) {
    const drag = seatDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (!drag.active) {
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (Math.hypot(dx, dy) <= touchMoveThreshold) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.25) {
        activateSeatDrag(drag);
      } else {
        clearTimeout(drag.timer);
        seatDragRef.current = null;
        suppressSeatClickRef.current = true;
        return;
      }
    }

    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    const steps = drag.pointerType === 'touch' ? Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8)) : 1;
    for (let step = 1; step <= steps; step += 1) {
      const element = document.elementFromPoint(drag.lastX + dx * step / steps, drag.lastY + dy * step / steps);
      const seatButton = element?.closest('button[data-seat-id]');
      if (!seatButton || !seatGridRef.current?.contains(seatButton)) continue;

      const seatId = seatButton.dataset.seatId;
      if (!seatId || drag.visitedSeats.has(seatId)) continue;
      drag.visitedSeats.add(seatId);
      if (seatButton.disabled) continue;

      if (!setSeatSelected(seatId, drag.shouldSelect)
        && drag.shouldSelect
        && selectedSeatsRef.current.length >= maxSeats
        && !drag.limitNotified) {
        onToast('Maximum number of seats selected.');
        drag.limitNotified = true;
      }
    }
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
  }

  function finishSeatDrag(event) {
    const drag = seatDragRef.current;
    if (drag?.pointerId === event.pointerId) {
      if (drag.timer) clearTimeout(drag.timer);
      if (!drag.active && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > touchMoveThreshold) {
        suppressSeatClickRef.current = true;
      }
      seatDragRef.current = null;
      unlockSeatSelectionScroll();
    }
  }

  function continueToGuestDetails() {
    if (!requestKey || bookedSeatsLoading || bookedSeatsError) {
      onToast(bookedSeatsError || 'Please wait for seat availability to load before continuing.');
      return;
    }
    if (selectedSeats.length !== maxSeats) {
      onToast('Please select all seats to continue.');
      return;
    }
    onNext(sortSeatIds(selectedSeats));
  }

  return (
    <fieldset className={`active ${styles.root}`} data-step="1">
      <StepHeader
        title="Step 2: Choose Your Seats"
        description={
          'Reserve the best seats in the house with our interactive seat picker.'
        }
      />
      <SeatSelectionStatus selectedCount={selectedSeats.length} maxSeats={maxSeats} />
      {bookedSeatsLoading && <BookingLoader>Checking seat availability...</BookingLoader>}
      {bookedSeatsError && (
        <div className="form-notice" role="alert">
          <p>Could not load seat availability: {bookedSeatsError}</p>
          <HeroButton
            variant={['primary', 'previous']}
            type="button"
            onClick={() => setRefresh((current) => current + 1)}
          >
            Retry
          </HeroButton>
        </div>
      )}
      <div className="seating-plan">
        <div className="screen-container"><div className="screen" /><div className="screen-text">MAIN CINEMA SCREEN</div></div>
        <div className="seat-legend-container">
          <div className="seat-legend">
            {myBookedSeats.length > 0 && (
              <div className="legend-item">
                <div className="legend-seat booked-seat my-booked-seat" />
                <span>Your seats</span>
              </div>
            )}
            <div className="legend-item"><div className="legend-seat selected-seat" /><span>Selected</span></div>
            <div className="legend-item"><div className="legend-seat" /><span>Available</span></div>
            <div className="legend-item"><div className="legend-seat booked-seat" /><span>Unavailable</span></div>
            <div className="legend-item">
              <div className="legend-seat seat-accessible">
                <img src={asset('assets/images/icons/accessible.png')} alt="" />
              </div>
              <span>Accessible</span>
            </div>
          </div>
        </div>
        <div
          className="seat-grid"
          aria-label="Cinema seating plan"
          ref={seatGridRef}
          onPointerMove={continueSeatDrag}
          onPointerUp={finishSeatDrag}
          onPointerCancel={finishSeatDrag}
          onLostPointerCapture={finishSeatDrag}
          onContextMenu={(event) => {
            if (seatDragRef.current?.pointerType === 'touch' && seatDragRef.current.active) event.preventDefault();
          }}
        >
          {Array.from({ length: 7 }, (_, rowIndex) => {
            const row = String.fromCharCode(65 + rowIndex);
            return (
              <div className="seat-row" key={row}>
                <span className="row-label">{row}</span>
                {Array.from({ length: row === 'G' ? 11 : 10 }, (_, seatIndex) => {
                  const seatId = `${row}${seatIndex + 1}`;
                  const isBooked = bookedSeats.includes(seatId);
                  const isMyBookedSeat = myBookedSeats.includes(seatId);
                  const isAccessible = accessibleSeats.has(seatId);
                  const isSelected = selectedSeats.includes(seatId);
                  return (
                    <span
                      className="seat-cell"
                      key={seatId}
                      onPointerEnter={(event) => handleSeatPointer(seatId, event)}
                      onPointerMove={(event) => handleSeatPointer(seatId, event)}
                      onPointerLeave={() => setHoveredSeat(null)}
                    >
                      {row !== 'G' && seatIndex === 5 && <span className="seat seat-spacer" aria-hidden="true" />}
                      <HeroButton
                        variant="seatControl"
                        className={`${isAccessible ? 'seat-accessible' : ''} ${isBooked ? 'booked-seat' : ''} ${isMyBookedSeat ? 'my-booked-seat' : ''} ${isSelected ? 'selected-seat' : ''}`}
                        type="button"
                        data-seat-id={seatId}
                        disabled={isBooked || bookedSeatsLoading || Boolean(bookedSeatsError)}
                        aria-label={`Seat ${seatId}${isAccessible ? ', accessible' : ''}${isMyBookedSeat ? ', in your booking' : isBooked ? ', booked' : ''}${isSelected ? ', selected' : ''}`}
                        aria-pressed={isSelected}
                        onPointerDown={(event) => startSeatDrag(seatId, event)}
                        onClick={(event) => {
                          // An active drag already toggled the starting seat.
                          const suppressClick = suppressSeatClickRef.current;
                          suppressSeatClickRef.current = false;
                          if (event.detail === 0 || !suppressClick) toggleSeat(seatId);
                        }}
                        onFocus={(event) => {
                          const bounds = event.currentTarget.getBoundingClientRect();
                          updateSeatTooltip(seatId, bounds.right, bounds.top);
                        }}
                        onBlur={() => setHoveredSeat(null)}
                      >
                        {isAccessible && <img src={asset('assets/images/icons/accessible.png')} alt="" className="seat-accessible-icon" />}
                      </HeroButton>
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
        {hoveredSeat && (
          <div
            className="seat-hover-tooltip"
            style={{ left: hoveredSeat.left, top: hoveredSeat.top }}
            aria-hidden="true"
          >
            <strong>{hoveredSeat.seatId}</strong>
          </div>
        )}
        <div className="selected-seats-badge">
          Selected Seats: <strong>{selectedSeats.length ? selectedSeats.join(', ') : 'None selected yet'}</strong>
        </div>
      </div>
      <StepActions
        onBack={onBack}
        onContinue={continueToGuestDetails}
        continueLabel="Next"
      />
    </fieldset>
  );
}
