import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  asset,
  HeroButton,
  Heading,
  Input,
  TicketPass,
} from '../../components';
import {
  convertGuestAccount,
  getApiErrorMessage,
  sortSeatIds,
} from '../../api/booking-api';
import { BookingStepHeader, StepHeader } from './BookingStepComponents';
import styles from './BookingConfirmation.module.css';

const walletPassesEnabled = import.meta.env.VITE_ENABLE_WALLET_PASSES === 'true';
const walletPassApiUrl = import.meta.env.VITE_WALLET_PASS_API_URL?.trim()
  || 'https://blockbuster-wallet-proxy.niallmclaughlin1998.workers.dev/';

export function BookingConfirmation({
  movie, time, screen, customer, bookingDetails, onToast, skipGuestInfo = false,
}) {
  const [walletLoading, setWalletLoading] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [convertedAccount, setConvertedAccount] = useState(null);
  const [conversionState, setConversionState] = useState({
    loading: false, error: '', complete: false, dismissed: false,
  });
  const bookingRef = bookingDetails.bookingRef;
  const selectedSeats = sortSeatIds(bookingDetails.seats);
  const movieTitle = bookingDetails.movieTitle || movie?.title || 'Movie';
  const customerEmail = bookingDetails.customerEmail || customer.email;
  const ticketCount = bookingDetails.tickets.reduce((total, ticket) => total + ticket.quantity, 0);
  const totalAmount = new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: bookingDetails.currency,
  }).format(bookingDetails.totalAmount);
  const conversionTokenAvailable = Boolean(
    bookingDetails.conversionToken
    && (!bookingDetails.conversionTokenExpiresAt
      || new Date(bookingDetails.conversionTokenExpiresAt).getTime() > Date.now()),
  );

  async function createAccount() {
    if (password.length < 8) {
      setConversionState((current) => ({ ...current, error: 'Use a password with at least 8 characters.' }));
      return;
    }
    if (password !== confirmPassword) {
      setConversionState((current) => ({ ...current, error: 'The passwords do not match.' }));
      return;
    }

    setConversionState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const account = await convertGuestAccount(bookingDetails.conversionToken, password);
      setConvertedAccount({ userId: account.userId, email: account.email });
      setConversionState((current) => ({ ...current, loading: false, complete: true }));
      setPassword('');
      setConfirmPassword('');
    } catch (error) {
      setConversionState((current) => ({ ...current, loading: false, error: error.message }));
    }
  }

  async function createWalletPass(walletType) {
    if (!walletPassesEnabled) {
      const walletName = walletType === 'apple' ? 'Apple Wallet' : 'Google Wallet';
      onToast(`${walletName} pass generation is disabled.`);
      return;
    }

    setWalletLoading(true);
    try {
      const logoUrl = new URL(
        asset('assets/images/logo/png/logo-180.png'),
        window.location.href,
      ).href;
      const ticketPayload = {
        bookingRef,
        movieName: movieTitle,
        barcodeValue: bookingRef,
        barcodeFormat: 'QR',
        logoText: 'Blockbuster Theatre',
        colorPreset: 'dark',
        expirationDays: 2,
        color: '#9d243b',
        logoURL: logoUrl,
        iconURL: logoUrl,
        primaryFields: [{ label: 'Movie', value: movieTitle }],
        secondaryFields: [
          { label: 'Date', value: bookingDetails.date },
          { label: 'Time', value: time || 'Not selected' },
        ],
        headerFields: [
          { label: 'Seat(s)', value: selectedSeats.join(', ') },
          { label: 'Screen', value: screen || 'Not selected' },
        ],
        backFields: [
          { label: 'Total', value: totalAmount },
          { label: 'Guest Email', value: customerEmail },
          { label: 'Booking Ref', value: bookingRef },
          {
            label: 'Status', value: bookingDetails.confirmationEmailSent
              ? 'BOOKING RESERVED - PAYMENT NOT TAKEN'
              : 'BOOKING RESERVED - CONFIRMATION EMAIL NOT SENT'
          },
        ],
        locations: [{
          latitude: 55.044358,
          longitude: -7.276147,
          relevantText: 'Blockbuster Theatre',
        }],
      };
      const response = await fetch(walletPassApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ticketPayload),
      });

      let passData;
      try {
        passData = await response.json();
      } catch (error) {
        throw new Error('The wallet service returned an invalid response.', { cause: error });
      }
      if (!response.ok || passData?.error) {
        throw new Error(
          getApiErrorMessage(passData) || `Wallet pass request failed (${response.status}).`,
        );
      }

      if (walletType === 'apple') {
        if (typeof passData.applePass !== 'string' || !passData.applePass) {
          throw new Error('The wallet service did not return an Apple Wallet pass.');
        }
        const passBytes = Uint8Array.from(
          window.atob(passData.applePass),
          (character) => character.charCodeAt(0),
        );
        const passUrl = URL.createObjectURL(
          new Blob([passBytes], { type: 'application/vnd.apple.pkpass' }),
        );
        const downloadLink = document.createElement('a');
        downloadLink.href = passUrl;
        downloadLink.download = `${bookingRef}.pkpass`;
        downloadLink.click();
        window.setTimeout(() => URL.revokeObjectURL(passUrl), 1000);
      } else {
        const googleSaveUrl = passData.googleSaveUrl;
        if (typeof googleSaveUrl !== 'string') {
          throw new Error('The wallet service did not return a Google Wallet link.');
        }
        const saveUrl = new URL(googleSaveUrl);
        if (saveUrl.protocol !== 'https:' || saveUrl.hostname !== 'pay.google.com') {
          throw new Error('The wallet service returned an invalid Google Wallet link.');
        }
        window.location.assign(saveUrl.href);
      }
    } catch (error) {
      console.error('Wallet pass creation failed:', error);
      onToast(`Could not create the wallet pass: ${error.message}`);
    } finally {
      setWalletLoading(false);
    }
  }

  return (
    <fieldset className={`active ${styles.root}`} data-step="4">
      <BookingStepHeader
        title="Booking Confirmed!"
        description={bookingDetails.confirmationEmailSent
          ? 'Your seats have been reserved. No payment was taken.'
          : 'Your reservation succeeded, but we could not send the confirmation email. No payment was taken.'}
        currentStep={4}
        skipGuestInfo={skipGuestInfo}
      />
      <TicketPass
        className="ticket-pass"
        movieTitle={movieTitle}
        date={bookingDetails.date}
        time={time}
        screen={screen}
        seats={selectedSeats}
        bookingRef={bookingRef}
        guestName={`${customer.firstName || ''} ${customer.surname || ''}`.trim()}
        ticketCount={ticketCount}
        total={totalAmount}
      />
      <div className="wallet-pass-actions">
        <HeroButton
          variant={['walletBadge', 'walletBadgeGroup']}
          type="button"
          aria-label="Add booking to Apple Wallet"
          disabled={walletLoading}
          onClick={() => createWalletPass('apple')}
        >
          <img src={asset('assets/images/icons/add-to-apple-wallet.svg')} alt="Add to Apple Wallet" />
        </HeroButton>
        <HeroButton
          variant={['walletBadge', 'walletBadgeGroup']}
          type="button"
          aria-label="Add booking to Google Wallet"
          disabled={walletLoading}
          onClick={() => createWalletPass('google')}
        >
          <img src={asset('assets/images/icons/add-to-google-wallet.svg')} alt="Add to Google Wallet" />
        </HeroButton>
      </div>
      {conversionTokenAvailable && !conversionState.dismissed && (
        <section className="guest-conversion-card" aria-labelledby="guest-conversion-title">
          {conversionState.complete ? (
            <div role="status">
              <Heading level={2} id="guest-conversion-title">Account created</Heading>
              <p>Your booking is now connected to the account for {convertedAccount.email}.</p>
            </div>
          ) : (
            <>
              <StepHeader
                title="Track your order easily next time!"
                description={`Create an account for ${customerEmail} to save your booking history. This is optional.`}
              />
              <div className="form-group">
                <label htmlFor="guest-account-password">Password</label>
                <Input
                  variant="bookingControl"
                  id="guest-account-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={conversionState.loading}
                />
              </div>
              <div className="form-group">
                <label htmlFor="guest-account-confirm-password">Confirm Password</label>
                <Input
                  variant="bookingControl"
                  id="guest-account-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  disabled={conversionState.loading}
                />
              </div>
              {confirmPassword && password !== confirmPassword && (
                <p className="form-notice" role="alert">The passwords do not match.</p>
              )}
              {conversionState.error && <p className="form-notice" role="alert">{conversionState.error}</p>}
              <div className="form-actions">
                <HeroButton
                  variant={['primary', 'bookingAction']}
                  direction="previous"
                  onClick={() => setConversionState((current) => ({ ...current, dismissed: true }))}
                  disabled={conversionState.loading}
                >
                  Maybe later
                </HeroButton>
                <HeroButton
                  variant={['primary', 'bookingAction']}
                  direction="next"
                  onClick={createAccount}
                  disabled={conversionState.loading || password.length < 8 || password !== confirmPassword}
                >
                  {conversionState.loading ? 'Creating account...' : 'Create Account'}
                </HeroButton>
              </div>
            </>
          )}
        </section>
      )}
      <HeroButton as={Link} variant={['primary', 'bookingAction']} to="/" direction="previous">
        Back to Home
      </HeroButton>
    </fieldset>
  );
}
