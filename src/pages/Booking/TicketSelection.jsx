import { useEffect, useMemo, useRef, useState } from 'react';
import { useConfig } from '../../context/ConfigContext';
import {
  CINEMA_SEAT_CAPACITY,
  createCheckoutPayload,
  getBookingSelections,
  getSelectionDateAvailability,
  getTicketPricing,
  isShowtimeIdForDate,
  selectionDisplayLabel,
  selectionKey,
  validateCheckout,
} from '../../api/booking-api';
import { movieSlug } from '../../components/MoviePoster';
import { DatePicker, HeroButton, Select, ShowtimeChip } from '../../components';
import styles from './TicketSelection.module.css';
import { AvailabilityIndicator } from './AvailabilityIndicator';
import { getFirstAvailableDate, getSingleAvailableShowtime } from '../../utils/booking-showtrime-utils';
import { BookingStepHeader } from './BookingStepComponents';
import { TicketTypeCard } from './TicketTypeCard/TicketTypeCard';

const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function capTicketSelections(tickets, maxTickets) {
  let remaining = maxTickets;
  const cappedTickets = {};

  for (const [tierId, quantity] of Object.entries(tickets)) {
    const cappedQuantity = Math.min(quantity, remaining);

    if (cappedQuantity > 0) cappedTickets[tierId] = cappedQuantity;
    remaining -= cappedQuantity;
  }

  return cappedTickets;
}

function createUpcomingDates() {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + offset);
    return {
      isoDate: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
      label: formatter.format(date).replace(/,/g, ''),
      weekday: weekdayNames[date.getDay()],
    };
  });
}

function createCalendarDate(isoDate) {
  if (!isoDate) return null;
  const parsedDate = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== isoDate) return null;
  return {
    isoDate,
    weekday: weekdayNames[parsedDate.getUTCDay()],
    label: new Intl.DateTimeFormat('en-GB', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(parsedDate).replace(/,/g, ''),
  };
}

function findDate(dates, dayParam) {
  const query = dayParam.trim().toLowerCase();
  return dates.find((date) => date.isoDate === query)
    || dates.find((date) => date.label.toLowerCase() === query)
    || dates.find((date) => date.weekday.toLowerCase() === query || date.weekday.slice(0, 3).toLowerCase() === query)
    || dates[0];
}

function toCalendarDate(isoDate) {
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

function toIsoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getCurrencySymbol(currency) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: currency || 'GBP',
  }).formatToParts(0).find((part) => part.type === 'currency')?.value || '£';
}

function getAvailabilityLevel(availability) {
  if (!availability?.showtimesCount) return 'none';
  const remainingPercent = availability.averageAvailableSeats / CINEMA_SEAT_CAPACITY;
  if (remainingPercent >= 0.6) return 'high';
  if (remainingPercent >= 0.25) return 'medium';
  return 'low';
}

function getInitialScreening(initialData, params) {
  const storedScreening = initialData.showtime;
  const storedDate = storedScreening?.date || initialData.date;
  if (isShowtimeIdForDate(storedScreening?.showtimeId, storedDate)) {
    return { date: storedDate, showtimeId: storedScreening.showtimeId };
  }

  const date = params.get('date');
  const showtimeId = params.get('showtimeId');
  return isShowtimeIdForDate(showtimeId, date) ? { date, showtimeId } : null;
}

export function TicketSelection({
  initialData = {}, onNext, onToast, skipGuestInfo = false,
}) {
  const { config } = useConfig();
  const maxTickets = Number.isInteger(config?.maxTickets) && config.maxTickets > 0
    ? config.maxTickets
    : 10;
  const dates = useMemo(() => createUpcomingDates(), []);
  const params = useMemo(
    () => new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search),
    [],
  );
  const [dateOverride, setDateOverride] = useState(() => (
    createCalendarDate(initialData.date)?.isoDate
    || createCalendarDate(params.get('date'))?.isoDate
    || createUpcomingDates()[0].isoDate
  ));
  const dateOverrideRef = useRef(dateOverride);
  const [selectionState, setSelectionState] = useState(() => ({
    selections: initialData.selection ? [initialData.selection] : [],
    loading: true,
    error: null,
    date: dateOverride,
  }));
  const [selectedKey, setSelectedKey] = useState(() => (
    initialData.selection ? selectionKey(initialData.selection) : ''
  ));
  const [selectedScreening, setSelectedScreening] = useState(() => getInitialScreening(initialData, params));
  const [ticketSelections, setTicketSelections] = useState(() => initialData.tickets || {});
  const tickets = useMemo(
    () => capTicketSelections(ticketSelections, maxTickets),
    [ticketSelections, maxTickets],
  );
  const [showtimeState, setShowtimeState] = useState({
    requestKey: '', showtimesByDate: {}, availableSeatsByShowtimeId: {}, error: null,
  });
  const [pricingState, setPricingState] = useState({
    requestKey: '', pricing: null, loading: false, error: null,
  });
  const [validationState, setValidationState] = useState({
    requestKey: '', quote: null, loading: false, error: null,
  });
  const [calendarAvailabilityState, setCalendarAvailabilityState] = useState({
    requestKey: '', availability: null, loading: false, error: null,
  });
  const [calendarAvailabilityRefresh, setCalendarAvailabilityRefresh] = useState(0);
  const initialSelectionResolvedRef = useRef(Boolean(initialData.selection));
  const calendarAvailabilityCacheRef = useRef(new Map());
  const pendingFirstAvailableDateRef = useRef('');
  const pendingShowtimeAutoSelectDateRef = useRef('');

  const selectionStateMatchesDate = selectionState.date === dateOverride;
  const selections = selectionState.selections;
  const selectionLoading = !selectionStateMatchesDate || selectionState.loading;
  const selectionError = selectionStateMatchesDate ? selectionState.error : null;
  const selectedSelection = selections.find((item) => selectionKey(item) === selectedKey) || null;
  const selectedSelectionRef = useRef(selectedSelection);
  const calendarAvailabilityRequestKey = selectedSelection ? selectionKey(selectedSelection) : '';
  const calendarAvailability = calendarAvailabilityState.requestKey === calendarAvailabilityRequestKey
    ? calendarAvailabilityState.availability
    : null;
  const calendarAvailabilityLoading = Boolean(calendarAvailabilityRequestKey && (
    calendarAvailabilityState.requestKey !== calendarAvailabilityRequestKey
    || calendarAvailabilityState.loading
  ));
  const calendarAvailabilityError = calendarAvailabilityState.requestKey === calendarAvailabilityRequestKey
    ? calendarAvailabilityState.error
    : null;
  const currentShowtimeState = showtimeState.requestKey === calendarAvailabilityRequestKey
    ? showtimeState
    : null;
  const showtimesByDate = currentShowtimeState?.showtimesByDate || {};
  const availableSeatsByShowtimeId = currentShowtimeState?.availableSeatsByShowtimeId || {};
  const showtimeLoading = Boolean(selectedSelection && !currentShowtimeState);
  const showtimeError = currentShowtimeState?.error || null;
  const currentDate = createCalendarDate(dateOverride)
    || createCalendarDate(findDate(dates, params.get('day') || '')?.isoDate)
    || dates[0];
  const date = currentDate?.isoDate || '';
  const day = currentDate?.weekday || '';
  const showtimes = selectedSelection ? showtimesByDate[date] || [] : [];
  const selectedShowtime = selectedScreening?.date === date
    ? showtimes?.find((slot) => slot.showtimeId === selectedScreening.showtimeId) || null
    : null;
  const time = selectedShowtime?.time || '';
  const screen = selectedShowtime?.screen || '';
  const totalTickets = Object.values(tickets).reduce((total, count) => total + count, 0);
  const pricingRequestKey = selectedSelection && time
    ? `${selectionKey(selectedSelection)}|${date}|${day}|${time}`
    : '';
  const pricing = pricingState.requestKey === pricingRequestKey ? pricingState.pricing : null;
  const pricingLoading = Boolean(pricingRequestKey && (
    pricingState.requestKey !== pricingRequestKey || pricingState.loading
  ));
  const pricingError = pricingState.requestKey === pricingRequestKey ? pricingState.error : null;
  const checkoutRequestKey = pricing && selectedSelection && totalTickets > 0
    ? JSON.stringify([selectionKey(selectedSelection), date, time, screen, tickets])
    : '';
  const validation = validationState.requestKey === checkoutRequestKey && checkoutRequestKey
    ? validationState
    : null;
  const validationLoading = Boolean(checkoutRequestKey && (
    validationState.requestKey !== checkoutRequestKey || validationState.loading
  ));
  const bookingStepLoading = selectionLoading
    || calendarAvailabilityLoading
    || showtimeLoading
    || pricingLoading
    || validationLoading;
  const ticketTotal = pricing?.ticketTiers.reduce(
    (total, tier) => total + tier.price * (tickets[tier.id] || 0),
    0,
  ) || 0;
  const displayedTotal = validation?.quote?.total ?? ticketTotal;

  useEffect(() => {
    selectedSelectionRef.current = selectedSelection;
  }, [selectedSelection]);

  useEffect(() => {
    const selection = selectedSelectionRef.current;
    if (!selection || !calendarAvailabilityRequestKey) return undefined;

    const requestKey = calendarAvailabilityRequestKey;
    const applyFirstAvailableDate = (availableShowtimes) => {
      if (pendingFirstAvailableDateRef.current !== requestKey) return;
      pendingFirstAvailableDateRef.current = '';

      const firstAvailableDate = getFirstAvailableDate(dates, availableShowtimes);
      if (!firstAvailableDate) return;
      pendingShowtimeAutoSelectDateRef.current = firstAvailableDate;
      if (firstAvailableDate === dateOverrideRef.current) return;

      dateOverrideRef.current = firstAvailableDate;
      setDateOverride(firstAvailableDate);
      setSelectedScreening(null);
      setPricingState({ requestKey: '', pricing: null, loading: false, error: null });
      setValidationState({ requestKey: '', quote: null, loading: false, error: null });
    };

    const cachedAvailability = calendarAvailabilityCacheRef.current.get(requestKey);
    if (cachedAvailability) {
      setCalendarAvailabilityState({
        requestKey, availability: cachedAvailability.availability, loading: false, error: null,
      });
      setShowtimeState({
        requestKey,
        showtimesByDate: cachedAvailability.showtimesByDate,
        availableSeatsByShowtimeId: cachedAvailability.availableSeatsByShowtimeId || {},
        error: null,
      });
      applyFirstAvailableDate(cachedAvailability.showtimesByDate);
      return undefined;
    }

    const controller = new AbortController();
    setCalendarAvailabilityState({ requestKey, availability: null, loading: true, error: null });
    let showtimesReady = false;
    let availableShowtimes = {};
    let availableSeatsByShowtimeId = {};
    getSelectionDateAvailability(selection, dates, controller.signal, (showtimesByDate) => {
      if (controller.signal.aborted) return;
      showtimesReady = true;
      availableShowtimes = showtimesByDate;
      setShowtimeState({
        requestKey, showtimesByDate, availableSeatsByShowtimeId: {}, error: null,
      });
      applyFirstAvailableDate(showtimesByDate);
    }, (showtimeAvailability) => {
      if (controller.signal.aborted) return;
      availableSeatsByShowtimeId = showtimeAvailability;
      setShowtimeState((current) => (
        current.requestKey === requestKey
          ? { ...current, availableSeatsByShowtimeId }
          : current
      ));
    })
      .then((availability) => {
        if (controller.signal.aborted) return;
        const result = {
          availability,
          showtimesByDate: availableShowtimes,
          availableSeatsByShowtimeId,
        };
        calendarAvailabilityCacheRef.current.set(requestKey, result);
        setCalendarAvailabilityState({ requestKey, availability, loading: false, error: null });
        const pendingDate = pendingShowtimeAutoSelectDateRef.current;
        if (pendingDate && pendingDate === dateOverrideRef.current) {
          pendingShowtimeAutoSelectDateRef.current = '';
          const showtime = getSingleAvailableShowtime(
            availableShowtimes[pendingDate],
            availableSeatsByShowtimeId,
          );
          if (showtime) {
            setSelectedScreening({ date: pendingDate, showtimeId: showtime.showtimeId });
          }
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          if (!showtimesReady) {
            setShowtimeState({
              requestKey,
              showtimesByDate: {},
              availableSeatsByShowtimeId: {},
              error: error.message,
            });
          }
          setCalendarAvailabilityState({
            requestKey, availability: null, loading: false, error: error.message,
          });
        }
      });
    return () => controller.abort();
  }, [calendarAvailabilityRequestKey, dates, calendarAvailabilityRefresh]);

  useEffect(() => {
    const controller = new AbortController();
    getBookingSelections(controller.signal, dateOverride)
      .then(({ selections: items, error: warning }) => {
        setSelectionState({
          selections: items, loading: false, error: warning, date: dateOverride,
        });
        if (initialSelectionResolvedRef.current) return;
        initialSelectionResolvedRef.current = true;

        const requestedOfferId = params.get('offerId');
        const requestedOffer = items.find((item) => (
          item.type === 'offer'
          && requestedOfferId
          && String(item.offerId) === requestedOfferId
        ));
        if (requestedOffer) {
          setSelectedKey(selectionKey(requestedOffer));
          return;
        }

        const requestedMovie = params.get('movie')?.trim().toLowerCase();
        const requested = items.find((item) => (
          item.type === 'movie'
          && requestedMovie
          && [item.title, item.slug, item.id, item.movieId, movieSlug(item)]
            .some((value) => String(value).toLowerCase() === requestedMovie)
        ));
        if (requested) setSelectedKey(selectionKey(requested));
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setSelectionState({ selections: [], loading: false, error: error.message, date: dateOverride });
      });
    return () => controller.abort();
  }, [params, dateOverride]);

  useEffect(() => {
    const selection = selectedSelectionRef.current;
    if (!pricingRequestKey || !selection) return undefined;

    const controller = new AbortController();
    const requestKey = pricingRequestKey;
    getTicketPricing(selection, date, time, controller.signal)
      .then((nextPricing) => {
        if (controller.signal.aborted) return;
        setPricingState({ requestKey, pricing: nextPricing, loading: false, error: null });
        setTicketSelections((current) => {
          const tierIds = new Set(nextPricing.ticketTiers.map((tier) => String(tier.id)));
          return Object.fromEntries(
            Object.entries(current).filter(([tierId]) => tierIds.has(tierId)),
          );
        });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setPricingState({ requestKey, pricing: null, loading: false, error: error.message });
        }
      });
    return () => controller.abort();
  }, [pricingRequestKey, date, time]);

  useEffect(() => {
    const selection = selectedSelectionRef.current;
    if (!checkoutRequestKey || !pricing || !selection) return undefined;

    const controller = new AbortController();
    const requestKey = checkoutRequestKey;
    const payload = createCheckoutPayload(selection, date, { time, screen }, tickets);
    validateCheckout(payload, controller.signal)
      .then((quote) => {
        if (!controller.signal.aborted) {
          setValidationState({ requestKey, quote, loading: false, error: null });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setValidationState({ requestKey, quote: null, loading: false, error: error.message });
        }
      });
    return () => controller.abort();
  }, [checkoutRequestKey, pricing, date, time, screen, tickets]);

  function changeSelection(value) {
    const cachedAvailability = calendarAvailabilityCacheRef.current.get(value);
    const firstAvailableDate = cachedAvailability
      ? getFirstAvailableDate(dates, cachedAvailability.showtimesByDate)
      : '';
    const autoSelectedShowtime = firstAvailableDate
      ? getSingleAvailableShowtime(
        cachedAvailability.showtimesByDate[firstAvailableDate],
        cachedAvailability.availableSeatsByShowtimeId,
      )
      : null;

    setSelectedKey(value);
    pendingFirstAvailableDateRef.current = cachedAvailability ? '' : value;
    pendingShowtimeAutoSelectDateRef.current = '';
    if (firstAvailableDate) {
      dateOverrideRef.current = firstAvailableDate;
      setDateOverride(firstAvailableDate);
    }
    setSelectedScreening(autoSelectedShowtime
      ? { date: firstAvailableDate, showtimeId: autoSelectedShowtime.showtimeId }
      : null);
    setTicketSelections({});
    setPricingState({ requestKey: '', pricing: null, loading: false, error: null });
    setValidationState({ requestKey: '', quote: null, loading: false, error: null });
  }

  function changeDate(isoDate) {
    pendingFirstAvailableDateRef.current = '';
    const cachedAvailability = calendarAvailabilityCacheRef.current.get(calendarAvailabilityRequestKey);
    const availableShowtime = selectedSelection && cachedAvailability
      ? getSingleAvailableShowtime(
        cachedAvailability.showtimesByDate[isoDate],
        cachedAvailability.availableSeatsByShowtimeId,
      )
      : null;
    pendingShowtimeAutoSelectDateRef.current = selectedSelection && !cachedAvailability ? isoDate : '';
    dateOverrideRef.current = isoDate;
    setTicketSelections({});
    setDateOverride(isoDate);
    setSelectedScreening(availableShowtime
      ? { date: isoDate, showtimeId: availableShowtime.showtimeId }
      : null);
    setPricingState({ requestKey: '', pricing: null, loading: false, error: null });
    setValidationState({ requestKey: '', quote: null, loading: false, error: null });
  }

  function changeTime(showtime) {
    if (showtime.showtimeId === selectedScreening?.showtimeId && date === selectedScreening?.date) return;

    pendingShowtimeAutoSelectDateRef.current = '';
    setSelectedScreening({ date, showtimeId: showtime.showtimeId });
    setTicketSelections({});
    setPricingState({ requestKey: '', pricing: null, loading: false, error: null });
    setValidationState({ requestKey: '', quote: null, loading: false, error: null });
  }

  function changeTicketCount(tierId, amount) {
    if (amount > 0 && totalTickets >= maxTickets) {
      onToast(`Maximum of ${maxTickets} tickets allowed.`);
      return;
    }
    if (amount < 0 && !tickets[tierId]) return;

    setTicketSelections({
      ...tickets,
      [tierId]: Math.max(0, (tickets[tierId] || 0) + amount),
    });
    setValidationState({ requestKey: '', quote: null, loading: false, error: null });
  }

  function continueToSeats() {
    if (!selectedSelection) {
      onToast('Please choose a film or special offer before selecting seats.');
      return;
    }
    if (!selectedShowtime || selectedScreening?.date !== date) {
      onToast('Please choose an available showtime before selecting seats.');
      return;
    }
    if (!totalTickets) {
      onToast('Please select at least one ticket before choosing seats.');
      return;
    }
    if (validationLoading) {
      onToast('Your ticket choices are still being confirmed. Please wait and try again.');
      return;
    }
    if (!validation?.quote) {
      onToast(validation?.error || 'Your ticket choices could not be confirmed. Please review them and try again.');
      return;
    }

    onNext({
      selection: selectedSelection,
      date,
      showtime: { ...selectedShowtime, date },
      tickets,
      quote: validation.quote,
      seats: [],
    });
  }

  const calendarAvailabilityReady = Boolean(calendarAvailability)
    && !calendarAvailabilityLoading
    && !calendarAvailabilityError;
  const enabledCalendarDates = calendarAvailabilityReady
    ? dates
      .filter(({ isoDate }) => calendarAvailability[isoDate]?.showtimesCount > 0)
      .map(({ isoDate }) => toCalendarDate(isoDate))
    : dates.map(({ isoDate }) => toCalendarDate(isoDate));

  return (
    <fieldset className={`active ${styles.root}`} data-step="0">
      <BookingStepHeader
        title="Choose Film & Tickets"
        description="Select your movie, screening time, and quantity of tickets."
        currentStep={0}
        skipGuestInfo={skipGuestInfo}
      />
      <div className="form-group">
        <label htmlFor="booking-movie">Select Film or Special Offer</label>
        <Select
          variant="bookingControl"
          id="booking-movie"
          aria-busy={selectionLoading}
          disabled={selectionLoading}
          value={selectedSelection ? selectionKey(selectedSelection) : ''}
          onChange={(event) => changeSelection(event.target.value)}
          required
        >
          <option value="" disabled>
            {selectionLoading ? 'Loading films and special offers...' : '-- Choose a Film or Special Offer --'}
          </option>
          <optgroup label="Movies">
            {selections.filter((item) => item.type === 'movie').map((item) => (
              <option value={selectionKey(item)} key={selectionKey(item)}>{item.label}</option>
            ))}
          </optgroup>
          <optgroup label="Special Offers">
            {selections.filter((item) => item.type === 'offer').map((item) => (
              <option value={selectionKey(item)} key={selectionKey(item)}>{selectionDisplayLabel(item)}</option>
            ))}
          </optgroup>
        </Select>
        {selectionError && <p className="form-notice" role="alert">{selectionError}</p>}
        {!selectionLoading && !selectionError && !selections.length
          && <p className="form-notice" role="status">No films or special offers are currently available.</p>}
      </div>
      <div className="date-time-group">
        <div className="form-group" aria-busy={calendarAvailabilityLoading}>
          <label htmlFor="booking-date">Screening Date</label>
          <DatePicker
            variant="booking"
            id="booking-date"
            selected={toCalendarDate(date)}
            minDate={toCalendarDate(dates[0]?.isoDate)}
            maxDate={toCalendarDate(dates.at(-1)?.isoDate)}
            includeDates={enabledCalendarDates}
            dateFormat="EEE d MMM yyyy"
            calendarClassName="booking-date-calendar"
            popperClassName="booking-date-popper"
            portalId="booking-date-picker-portal"
            inputMode="none"
            showPopperArrow
            dayClassName={(calendarDate) => {
              const availability = calendarAvailability?.[toIsoDate(calendarDate)];
              return calendarAvailabilityReady
                ? `booking-calendar-day--${getAvailabilityLevel(availability)}`
                : '';
            }}
            renderDayContents={(dayNumber, calendarDate) => {
              const availability = calendarAvailability?.[toIsoDate(calendarDate)];
              const level = getAvailabilityLevel(availability);
              const tooltip = level === 'none'
                ? 'No showings'
                : `${level[0].toUpperCase()}${level.slice(1)} availability: ${Math.round(availability.averageAvailableSeats)} average seats left across ${availability.showtimesCount} showing${availability.showtimesCount === 1 ? '' : 's'}`;
              return (
                <span className="booking-calendar-day-content" title={tooltip}>
                  {dayNumber}
                  {calendarAvailabilityReady && level !== 'none' && (
                    <AvailabilityIndicator
                      className="booking-calendar-availability-indicator"
                      level={level}
                    />
                  )}
                </span>
              );
            }}
            onChange={(selectedDate) => {
              if (selectedDate) changeDate(toIsoDate(selectedDate));
            }}
            disabled={!selectedSelection}
            required
          />
          {calendarAvailabilityError && (
            <p className="form-notice" role="alert">
              Could not load date availability: {calendarAvailabilityError}{' '}
              <HeroButton
                className="booking-calendar-retry"
                type="button"
                onClick={() => {
                  if (calendarAvailabilityRequestKey) {
                    calendarAvailabilityCacheRef.current.delete(calendarAvailabilityRequestKey);
                  }
                  setCalendarAvailabilityRefresh((current) => current + 1);
                }}
              >
                Retry
              </HeroButton>
            </p>
          )}
          {!dates.length && (
            <span className="showtime-placeholder" role="status">
              {showtimeLoading ? 'Loading screening dates...' : 'No screening dates available'}
            </span>
          )}
        </div>
        <div className="form-group">
          <label>Select Showtime</label>
          <div className="showtime-chips" aria-label="Available showtimes" aria-busy={showtimeLoading}>
            {!selectedSelection
              ? <span className="showtime-placeholder">Select a film or offer to see available showtimes.</span>
              : showtimeLoading
                ? <span className="showtime-placeholder booking-field-loading" role="status">Updating showtimes...</span>
                : showtimeError
                  ? <span className="form-notice" role="alert">{showtimeError}</span>
                  : showtimes?.length
                    ? showtimes.map((showtime) => {
                      const availableSeats = availableSeatsByShowtimeId[showtime.showtimeId];
                      const availability = Number.isFinite(availableSeats)
                        ? { showtimesCount: 1, averageAvailableSeats: availableSeats }
                        : null;
                      const availabilityLevel = getAvailabilityLevel(availability);
                      const availabilityTitle = availabilityLevel === 'none'
                        ? undefined
                        : `${availabilityLevel[0].toUpperCase()}${availabilityLevel.slice(1)} availability: ${availableSeats} seat${availableSeats === 1 ? '' : 's'} left`;

                      return (
                        <ShowtimeChip
                          className="booking-showtime-chip"
                          active={selectedShowtime?.showtimeId === showtime.showtimeId}
                          key={showtime.showtimeId}
                          onClick={() => changeTime(showtime)}
                          time={showtime.time}
                          screen={showtime.screen}
                          title={availabilityTitle}
                        >
                          <AvailabilityIndicator
                            className="booking-showtime-availability-indicator"
                            level={availabilityLevel}
                          />
                        </ShowtimeChip>
                      );
                    })
                    : <span className="showtime-placeholder">
                      {selectedSelection.type === 'offer'
                        ? 'No showtimes are available for this offer and day.'
                        : 'No showtimes available for this selection and day.'}
                    </span>}
          </div>
        </div>
      </div>
      <div className="form-group ticket-type-list" aria-busy={pricingLoading || validationLoading}>
        <label>Select Ticket Types</label>
        {!selectionLoading
          && !showtimeLoading
          && !showtimeError
          && !pricingLoading
          && !pricingError
          && !time
          && (!selectedSelection || showtimes?.length > 0)
          && (
            <p className="showtime-placeholder" role="status">
              {selectedSelection
                ? 'Select a showtime to view ticket types and prices.'
                : 'Choose a film and showtime to view ticket types and prices.'}
            </p>
          )}
        {pricingError && <p className="form-notice" role="alert">{pricingError}</p>}
        {!pricingLoading && !pricingError && selectedSelection && time && !pricing?.ticketTiers.length
          && <p className="form-notice" role="status">No ticket types are available for this showtime.</p>}
        <div className={styles.ticketTypeGrid}>
          {pricing?.ticketTiers.map((tier) => (
            <TicketTypeCard
              key={tier.id}
              id={String(tier.id)}
              title={tier.label}
              price={tier.price}
              currencySymbol={getCurrencySymbol(tier.currency)}
              description={tier.description}
              quantity={tickets[tier.id] || 0}
              max={(tickets[tier.id] || 0) + maxTickets - totalTickets}
              onIncrement={(id) => changeTicketCount(id, 1)}
              onDecrement={(id) => changeTicketCount(id, -1)}
            />
          ))}
        </div>
        {validation?.error && <p className="form-notice" role="alert">{validation.error}</p>}
      </div>
      <div className="booking-subtotal-bar">
        <div className="subtotal-item booking-subtotal-values">
          <div className="subtotal-metric">
            <span>Selected:</span>
            <strong>{totalTickets} Seat{totalTickets === 1 ? '' : 's'}</strong>
          </div>
          <div className="subtotal-metric">
            <span>Total:</span>
            <strong>{new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(displayedTotal)}</strong>
          </div>
        </div>
      </div>
      <HeroButton
        variant={['primary', 'bookingAction', 'bookingContinue']}
        className={bookingStepLoading ? 'is-loading' : ''}
        direction="next"
        onClick={continueToSeats}
        disabled={bookingStepLoading}
        aria-busy={bookingStepLoading}
        aria-label={bookingStepLoading ? 'Updating booking options' : undefined}
      >
        {bookingStepLoading && <span className="booking-button-spinner" aria-hidden="true" />}
        Select Seats
      </HeroButton>
    </fieldset>
  );
}