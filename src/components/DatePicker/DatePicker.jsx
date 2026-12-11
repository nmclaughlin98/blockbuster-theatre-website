import { forwardRef, useLayoutEffect, useRef } from 'react';
import ReactDatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { Input } from '../forms';
import styles from './DatePicker.module.css';

function joinClassNames(...classNames) {
  return classNames.filter(Boolean).join(' ');
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function isTodayAvailable(today, {
  disabled, minDate, maxDate, includeDates, excludeDates, includeDateIntervals, excludeDateIntervals, filterDate,
}) {
  const day = startOfDay(today);
  const matchesDay = (date) => startOfDay(date instanceof Date ? date : date.date) === day;
  const includesInstant = ({ start, end }) => {
    const first = Math.min(start.getTime(), end.getTime());
    const last = Math.max(start.getTime(), end.getTime());
    return day >= first && day <= last;
  };
  return !disabled
    && (!minDate || day >= startOfDay(minDate))
    && (!maxDate || day <= startOfDay(maxDate))
    && (!includeDates || includeDates.some(matchesDay))
    && (!excludeDates || !excludeDates.some(matchesDay))
    && (!includeDateIntervals || includeDateIntervals.some(includesInstant))
    && (!excludeDateIntervals || !excludeDateIntervals.some(includesInstant))
    && (!filterDate || filterDate(new Date(day)));
}

const DatePickerInput = forwardRef(function DatePickerInput({ value, inputVariant, ...props }, ref) {
  return <Input {...props} ref={ref} variant={['datePickerInput', inputVariant]} value={value ?? ''} />;
});

function CalendarHeader({ headerProps, navigationRef, locale, renderCustomHeader }) {
  const { date, monthDate, customHeaderCount, changeYear, decreaseMonth, increaseMonth, prevMonthButtonDisabled, nextMonthButtonDisabled } = headerProps;
  useLayoutEffect(() => {
    if (customHeaderCount !== 0) return undefined;
    navigationRef.current = { date, changeYear, decreaseMonth, increaseMonth };
    return () => { navigationRef.current = null; };
  }, [date, customHeaderCount, changeYear, decreaseMonth, increaseMonth, navigationRef]);

  if (renderCustomHeader) return renderCustomHeader(headerProps);
  return (
    <>
      <button
        type="button"
        className="react-datepicker__navigation react-datepicker__navigation--previous"
        aria-label="Previous Month"
        disabled={prevMonthButtonDisabled}
        onClick={decreaseMonth}
      >
        <span className="react-datepicker__navigation-icon react-datepicker__navigation-icon--previous" />
      </button>
      <h2 className="react-datepicker__current-month">
        {new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(monthDate)}
      </h2>
      <button
        type="button"
        className="react-datepicker__navigation react-datepicker__navigation--next"
        aria-label="Next Month"
        disabled={nextMonthButtonDisabled}
        onClick={increaseMonth}
      >
        <span className="react-datepicker__navigation-icon react-datepicker__navigation-icon--next" />
      </button>
    </>
  );
}

export function DatePicker({
  variant = 'default',
  className,
  calendarClassName,
  calendarIconClassName,
  wrapperClassName,
  inputMode,
  customInput,
  formatWeekDay = (dayName) => dayName.slice(0, 3),
  onChangeRaw,
  onKeyDown,
  renderDayContents,
  readOnly = false,
  showIcon = true,
  toggleCalendarOnIconClick = true,
  ...props
}) {
  const navigationRef = useRef(null);
  const variantClass = variant ? `date-picker--${variant}` : '';
  const calendarVariantClass = variant ? `date-picker-calendar--${variant}` : '';
  const disabledClass = props.disabled ? 'date-picker__wrapper--disabled' : '';
  const datePickerInput = customInput ?? (
    <DatePickerInput
      inputMode={inputMode}
      inputVariant={variant === 'booking' ? 'bookingControl' : undefined}
    />
  );
  const handleChangeRaw = (event, ...args) => {
    onChangeRaw?.(event, ...args);
    if (event?.type === 'change' && !event.defaultPrevented) event.preventDefault();
  };
  const handleKeyDown = (event) => {
    onKeyDown?.(event);
    if (!event.defaultPrevented && (event.key.length === 1 || ['Backspace', 'Delete'].includes(event.key))) {
      event.preventDefault();
    }
  };
  const locale = typeof props.locale === 'string' ? props.locale : props.locale?.code || 'en-GB';

  return (
    <ReactDatePicker
      {...props}
      className={joinClassNames(styles['date-picker__input'], variantClass, className)}
      calendarClassName={joinClassNames(styles['date-picker__calendar'], calendarVariantClass, calendarClassName)}
      calendarIconClassName={joinClassNames(styles['date-picker__calendar-icon'], calendarIconClassName)}
      wrapperClassName={joinClassNames(styles['date-picker__wrapper'], disabledClass, wrapperClassName)}
      customInput={datePickerInput}
      formatWeekDay={formatWeekDay}
      onChangeRaw={handleChangeRaw}
      onKeyDown={handleKeyDown}
      renderDayContents={renderDayContents}
      renderCustomHeader={(headerProps) => (
        <CalendarHeader
          headerProps={headerProps}
          navigationRef={navigationRef}
          locale={locale}
          renderCustomHeader={props.renderCustomHeader}
        />
      )}
      todayButton={(
        <button
          type="button"
          className={styles.todayButton}
          onClick={(event) => {
            const today = new Date();
            if (readOnly || !isTodayAvailable(today, props)) {
              event.stopPropagation();
              const { date, changeYear, decreaseMonth, increaseMonth } = navigationRef.current;
              if (date.getFullYear() !== today.getFullYear()) changeYear(today.getFullYear());
              const monthDifference = today.getMonth() - date.getMonth();
              for (let i = 0; i < Math.abs(monthDifference); i += 1) {
                if (monthDifference < 0) decreaseMonth();
                else increaseMonth();
              }
            }
          }}
        >
          Today
        </button>
      )}
      readOnly={readOnly}
      calendarStartDay={1}
      showIcon={showIcon}
      toggleCalendarOnIconClick={toggleCalendarOnIconClick}
    />
  );
}
