import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookingTicket } from '../TicketPass/BookingTicket';
import { HeroButton } from '../HeroButtons/HeroButton';
import styles from './TicketModal.module.css';

const CLOSE_ANIMATION_DURATION = 360;

export function TicketModal({ booking, onClose, showQRCode = true }) {
  const closeButtonRef = useRef(null);
  const closeTimerRef = useRef(null);
  const isClosingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const requestClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    if (!window.matchMedia
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onCloseRef.current();
      return;
    }

    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onCloseRef.current();
    }, CLOSE_ANIMATION_DURATION);
  }, []);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const alreadyLocked = document.body.classList.contains('noScroll');
    document.body.classList.add('noScroll');
    closeButtonRef.current?.focus();

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        closeButtonRef.current?.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (!alreadyLocked) document.body.classList.remove('noScroll');
      if (previousFocus?.isConnected && typeof previousFocus.focus === 'function') previousFocus.focus();
    };
  }, [requestClose]);

  return createPortal(
    <div
      className={isClosing
        ? `${styles.backdrop} ${styles.backdropClosing}`
        : styles.backdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <section
        className={isClosing
          ? `${styles.dialog} ${styles.dialogClosing}`
          : styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={showQRCode ? 'Your ticket' : 'Booking details'}
      >
        <BookingTicket
          booking={booking}
          showQRCode={showQRCode}
          headerAction={(
            <HeroButton
              variant="ticketModalClose"
              ref={closeButtonRef}
              type="button"
              onClick={requestClose}
              aria-label={showQRCode ? 'Close ticket' : 'Close booking details'}
            >
              &times;
            </HeroButton>
          )}
        />
      </section>
    </div>,
    document.body,
  );
}
