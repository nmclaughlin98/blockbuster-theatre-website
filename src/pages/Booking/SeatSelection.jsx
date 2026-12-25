import { useEffect, useRef, useState } from 'react';
import { asset, HeroButton } from '../../components';
import { getBookedSeatDetails, sortSeatIds } from '../../api/booking-api';
import { BookingLoader, BookingStepHeader, StepActions } from './BookingStepComponents';
import { SeatSelectionStatus } from './SeatSelectionStatus';
import styles from './SeatSelection.module.css';

const accessibleSeats = new Set(['A1', 'A5', 'A6', 'A10']);
const touchHoldDelay = 250;
const clickSuppressionDelay = 700;
const minimumDragDistance = 3;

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

export function SeatSelection({
  initialData, onBack, onNext, onToast, skipGuestInfo = false,
}) {
  const [selectedSeats, setSelectedSeats] = useState(() => sortSeatIds(initialData.seats || []));
  const [hoveredSeat, setHoveredSeat] = useState(null);
  const [dragOriginSeatId, setDragOriginSeatId] = useState(null);
  const [dragPreviewSeats, setDragPreviewSeats] = useState([]);
  const isMultiRowDragActive = dragOriginSeatId !== null;
  const selectedSeatsRef = useRef(selectedSeats);
  const seatGridRef = useRef(null);
  const seatDragRef = useRef(null);
  const suppressSeatClickRef = useRef(false);
  const clickSuppressionTimerRef = useRef(null);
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
  const maxSeatsRef = useRef(maxSeats);
  useEffect(() => {
    maxSeatsRef.current = maxSeats;
  }, [maxSeats]);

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
      clearTimeout(clickSuppressionTimerRef.current);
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
    if (shouldSelect && currentSeats.length >= maxSeatsRef.current) return false;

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
      && selectedSeatsRef.current.length >= maxSeatsRef.current) {
      onToast('Maximum number of seats selected.');
    }
  }

  function updateSeatDuringDrag(drag, seatId) {
    const wasSelected = selectedSeatsRef.current.includes(seatId);
    const updated = setSeatSelected(seatId, drag.shouldSelect);
    if (updated && drag.shouldSelect && !wasSelected) {
      setDragPreviewSeats((seats) => [...seats, seatId]);
    }
    return updated;
  }

  function seatAtPoint(x, y) {
    const seat = document.elementFromPoint(x, y)?.closest('button[data-seat-id]');
    if (!seat || !seatGridRef.current?.contains(seat)) return null;
    const bounds = seat.getBoundingClientRect();
    return x > bounds.left && x < bounds.right && y > bounds.top && y < bounds.bottom
      ? seat
      : null;
  }

  function activateSeatDrag(drag) {
    if (seatDragRef.current !== drag) return false;
    if (drag.timer) clearTimeout(drag.timer);
    drag.timer = null;
    const shouldSelect = !selectedSeatsRef.current.includes(drag.seatId);
    if (drag.pointerType === 'touch' && shouldSelect && selectedSeatsRef.current.length >= maxSeatsRef.current) {
      return false;
    }
    drag.active = true;
    drag.shouldSelect = shouldSelect;
    suppressSeatClickRef.current = true;
    setHoveredSeat(null);
    lockSeatSelectionScroll(drag.pointerType);

    if (!updateSeatDuringDrag(drag, drag.seatId) && drag.shouldSelect
      && selectedSeatsRef.current.length >= maxSeatsRef.current) {
      onToast('Maximum number of seats selected.');
      drag.limitNotified = true;
    }
    return true;
  }

  function startSeatDrag(event) {
    if (!event.isPrimary || event.button !== 0 || !['mouse', 'pen', 'touch'].includes(event.pointerType)) return;
    if (seatDragRef.current) return;
    const seat = seatAtPoint(event.clientX, event.clientY);
    if (!seat || seat.disabled) return;
    const seatId = seat.dataset.seatId;

    const drag = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      seatId,
      seat,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      active: false,
      hasDragIntent: false,
      timer: null,
      shouldSelect: false,
      visitedSeats: new Set([seatId]),
      limitNotified: false,
    };
    seatDragRef.current = drag;
    if (event.pointerType === 'touch') {
      if (selectedSeatsRef.current.length < maxSeatsRef.current || selectedSeatsRef.current.includes(seatId)) {
        drag.timer = setTimeout(() => {
          if (seatAtPoint(drag.lastX, drag.lastY) === drag.seat && activateSeatDrag(drag)) {
            setDragOriginSeatId(drag.seatId);
          }
        }, touchHoldDelay);
      }
    } else {
      seat.setPointerCapture(event.pointerId);
      activateSeatDrag(drag);
    }
  }

  function continueSeatDrag(event) {
    const drag = seatDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (!drag.active) {
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      return;
    }

    let startingDrag = false;
    if (!drag.hasDragIntent) {
      const seat = seatAtPoint(event.clientX, event.clientY);
      const originBounds = drag.seat.getBoundingClientRect();
      const horizontalTravel = Math.abs(event.clientX - drag.startX);
      const verticalTravel = Math.abs(event.clientY - drag.startY);
      if (!seat || seat === drag.seat
        || seat.closest('.seat-row') !== drag.seat.closest('.seat-row')
        || horizontalTravel <= minimumDragDistance || horizontalTravel <= verticalTravel
        || (event.clientX >= originBounds.left && event.clientX <= originBounds.right)) {
        drag.lastX = event.clientX;
        drag.lastY = event.clientY;
        return;
      }
      drag.hasDragIntent = true;
      startingDrag = true;
    }

    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    // Sample active touch paths so fast drags do not skip seats.
    const steps = drag.pointerType === 'touch' ? Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8)) : 1;
    for (let step = 1; step <= steps; step += 1) {
      const seatButton = seatAtPoint(drag.lastX + dx * step / steps, drag.lastY + dy * step / steps);
      if (!seatButton) continue;
      if (startingDrag && seatButton.closest('.seat-row') !== drag.seat.closest('.seat-row')) continue;

      const seatId = seatButton.dataset.seatId;
      if (!seatId || drag.visitedSeats.has(seatId)) continue;
      drag.visitedSeats.add(seatId);
      if (seatButton.disabled) continue;

      if (!updateSeatDuringDrag(drag, seatId)
        && drag.shouldSelect
        && selectedSeatsRef.current.length >= maxSeatsRef.current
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
      seatDragRef.current = null;
      if (event.type === 'pointerup' && drag.pointerType === 'touch' && !drag.active
        && seatAtPoint(event.clientX, event.clientY) === drag.seat) {
        toggleSeat(drag.seatId);
      }
      if (drag.active && drag.shouldSelect) setDragPreviewSeats([]);
      if (drag.pointerType === 'touch') setDragOriginSeatId(null);
      unlockSeatSelectionScroll();
    }
    if (event.type !== 'lostpointercapture' && suppressSeatClickRef.current) {
      clearTimeout(clickSuppressionTimerRef.current);
      clickSuppressionTimerRef.current = setTimeout(() => {
        suppressSeatClickRef.current = false;
      }, clickSuppressionDelay);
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
      <BookingStepHeader
        title="Choose Your Seats"
        description={
          'Reserve the best seats in the house with our interactive seat picker.'
        }
        currentStep={1}
        skipGuestInfo={skipGuestInfo}
      />
      <SeatSelectionStatus
        selectedCount={selectedSeats.length}
        maxSeats={maxSeats}
        isMultiRowDragActive={isMultiRowDragActive}
      />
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
          onPointerDownCapture={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            clearTimeout(clickSuppressionTimerRef.current);
            suppressSeatClickRef.current = true;
          }}
          onPointerDown={startSeatDrag}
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
                        data-drag-origin={dragOriginSeatId === seatId ? 'true' : undefined}
                        data-drag-preview={isSelected && dragPreviewSeats.includes(seatId) ? 'true' : undefined}
                        disabled={isBooked || bookedSeatsLoading || Boolean(bookedSeatsError)}
                        aria-label={`Seat ${seatId}${isAccessible ? ', accessible' : ''}${isMyBookedSeat ? ', in your booking' : isBooked ? ', booked' : ''}${isSelected ? ', selected' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => {
                          const suppressClick = suppressSeatClickRef.current;
                          suppressSeatClickRef.current = false;
                          clearTimeout(clickSuppressionTimerRef.current);
                          if (!suppressClick) toggleSeat(seatId);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') suppressSeatClickRef.current = false;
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
