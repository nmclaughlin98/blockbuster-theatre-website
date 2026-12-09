import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useConfig } from '../../context/ConfigContext';
import {
  COGNITO_AUTH_STATE_CHANGE_EVENT,
  cognitoAuth,
  getCognitoAccessToken,
  getCognitoFullName,
} from '../../auth/cognitoAuth';
import {
  HeroButton,
  Heading,
  Input,
  Layout,
  TicketModal,
  UserAvatar,
} from '../../components';
import { DownloadIcon, EyeIcon } from '../../components/Button/icons';
import { MOVIES_API_URL } from '../../config';
import { getPosterUrl } from '../../utils/post-image-utils';
import { getAccountBookings, getMovieDetail } from '../../api/booking-api';
import styles from './Account.module.css';

function theatreCutoff(now) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(now - 30 * 60 * 1000));
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}`;
}

function formatDate(date) {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

function formatMemberSince(value) {
  const date = new Date(value);
  if (typeof value !== 'string' || Number.isNaN(date.getTime())) return 'Not available';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(date);
}

function getProfile(session) {
  const claims = session.tokens?.idToken?.payload ?? {};
  const readClaim = (value) => typeof value === 'string' ? value.trim() : '';
  return {
    name: getCognitoFullName(session),
    email: readClaim(claims.email),
    phone: readClaim(claims.phone_number),
    memberSince: readClaim(claims.member_since),
  };
}

async function downloadTicket(booking) {
  if (!booking.bookingId) throw new Error('A booking ID is required to download a ticket.');

  const accessToken = await getCognitoAccessToken();
  if (!accessToken) throw new Error('You must be logged in to download a ticket.');

  const response = await fetch(
    `${MOVIES_API_URL}/bookings/${booking.bookingId}/ticket`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to download ticket: ${response.status} ${errorText}`);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${booking.bookingRef.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 100) || 'ticket'}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function Profile({ profile }) {
  return (
    <section className={styles.profileCard} aria-labelledby="profile-heading">
      <div className={styles.cardHeader}>
        <Heading level={2} variant="accountCardTitle" id="profile-heading">My Profile</Heading>
        <Link className={styles.panelAction} to="/account?tab=settings">
          <span className={styles.panelActionIcon} aria-hidden="true">edit_line</span>
          Edit Profile
        </Link>
      </div>
      <div className={styles.identity}>
        <UserAvatar name={profile.name} size="profile" />
        <div className={styles.identityText}>
          <strong>{profile.name || 'Name unavailable'}</strong>
          <span>{profile.email || 'Email unavailable'}</span>
        </div>
      </div>
      <div className={styles.profileFields}>
        <div className={styles.field}>
          <span>Full name</span>
          <p>{profile.name || 'Not available'}</p>
        </div>
        <div className={styles.field}>
          <span>Email address</span>
          <p>{profile.email || 'Not available'}</p>
        </div>
        <div className={styles.field}>
          <span>Phone number</span>
          <p>{profile.phone || 'Not available'}</p>
        </div>
        <div className={styles.field}>
          <span>Member since</span>
          <p>{formatMemberSince(profile.memberSince)}</p>
        </div>
      </div>
    </section>
  );
}

function SecuritySettings() {
  return (
    <section className={styles.securityCard} aria-labelledby="security-heading">
      <div className={styles.cardHeader}>
        <Heading level={2} variant="accountCardTitle" id="security-heading">Account &amp; Security</Heading>
      </div>
      <div className={styles.securityContent}>
        <HeroButton variant="secondary" shape="pill" disabled>Change password</HeroButton>
        <div className={styles.alertSettings}>
          {['Email alerts', 'SMS alerts'].map((label) => (
            <label className={styles.alertSetting} key={label}>
              <span>{label}</span>
              <Input variant="accountAlert" type="checkbox" role="switch" disabled aria-describedby="security-unavailable" />
              <span className={styles.switch} aria-hidden="true" />
            </label>
          ))}
        </div>
      </div>
      <p className={styles.note} id="security-unavailable">Password changes and alert preferences are not available yet.</p>
    </section>
  );
}

function loadPosterImage(src, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    const image = new window.Image();
    const finish = (error) => {
      image.onload = null;
      image.onerror = null;
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve();
    };
    const abort = () => finish();
    image.onload = () => finish();
    image.onerror = () => finish(new Error('The poster image could not be loaded.'));
    signal.addEventListener('abort', abort, { once: true });
    image.src = src;
  });
}

function BookingPoster({ movieId, movieTitle, posterUrl }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const src = getPosterUrl(posterUrl, 'w185') || posterUrl;

  return (
    <div className={styles.posterPlaceholder}>
      {src && src !== failedSrc ? (
        <img
          src={src}
          alt={`${movieTitle} poster`}
          width="56"
          height="80"
          onError={() => {
            console.warn('Unable to load booking poster image.', { movieId });
            setFailedSrc(src);
          }}
        />
      ) : (
        <svg viewBox="0 0 24 24" fill="none" role="img" aria-label="Poster unavailable">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
        </svg>
      )}
    </div>
  );
}

function BookingViewControls({ view, setView }) {
  return (
    <div className={styles.switcher} aria-label="Booking view">
      <HeroButton variant="accountSwitcher" type="button" aria-pressed={view === 'upcoming'} onClick={() => setView('upcoming')}>Upcoming</HeroButton>
      <HeroButton variant="accountSwitcher" type="button" aria-pressed={view === 'history'} onClick={() => setView('history')}>History</HeroButton>
    </div>
  );
}

function BookingListContent({
  account,
  bookings,
  posters,
  view,
  setSelectedBooking,
  maxItems,
  downloadTicketFile,
}) {
  const [downloadStates, setDownloadStates] = useState({});
  const displayedBookings = maxItems === undefined ? bookings : bookings.slice(0, maxItems);

  async function handleTicketDownload(booking) {
    if (!booking.bookingId || !booking.bookingRef || downloadStates[booking.bookingId]?.downloading) return;

    setDownloadStates((previous) => ({
      ...previous,
      [booking.bookingId]: { downloading: true, error: '' },
    }));

    try {
      await downloadTicketFile(booking);
    } catch (error) {
      console.error('Unable to download ticket.', error);
      setDownloadStates((previous) => ({
        ...previous,
        [booking.bookingId]: {
          downloading: false,
          error: 'Could not download your ticket. Please try again.',
        },
      }));
      return;
    }

    setDownloadStates((previous) => ({
      ...previous,
      [booking.bookingId]: { downloading: false, error: '' },
    }));
  }

  return (
    <div className={styles.bookingContent}>
      {account.status === 'bookings-loading' && (
        <div role="status" className={styles.loading}>
          <span className="loader" aria-hidden="true" />
          <span>Loading bookings...</span>
        </div>
      )}
      {account.status === 'bookings-error' && <p role="alert" className={styles.error}>Could not load your bookings. Please refresh and try again.</p>}
      {account.status === 'ready' && (
        displayedBookings.length ? (
          <ul className={styles.bookings}>
            {displayedBookings.map((booking) => (
              <li className={styles.booking} key={booking.bookingId}>
                <div className={styles.bookingDetails}>
                  <BookingPoster
                    movieId={booking.movieId}
                    movieTitle={booking.movieTitle}
                    posterUrl={posters[booking.movieId]}
                  />
                  <div className={styles.bookingText}>
                    <h3>{booking.movieTitle}</h3>
                    <p>{formatDate(booking.date)} at {booking.time}</p>
                    <p>Screen {booking.screen} · Seats {booking.seats.join(', ')}</p>
                    {booking.bookingRef && <p className={styles.reference}>Ref: {booking.bookingRef}</p>}
                  </div>
                </div>
                <div className={styles.bookingActions}>
                  <HeroButton
                    variant={view === 'upcoming' ? 'primary' : 'secondary'}
                    shape="rounded"
                    disabled={view === 'upcoming' && !booking.bookingRef}
                    leftIcon={<EyeIcon />}
                    onClick={() => setSelectedBooking(booking)}
                    className={styles.ticketActionButton}
                  >
                    {view === 'upcoming' ? 'View ticket' : 'View details'}
                  </HeroButton>
                  {view === 'upcoming' && (
                    <>
                      <HeroButton
                        variant="secondary"
                        shape="rounded"
                        leftIcon={<DownloadIcon />}
                        disabled={downloadStates[booking.bookingId]?.downloading || !booking.bookingRef || !booking.bookingId}
                        onClick={() => handleTicketDownload(booking)}
                        className={styles.ticketActionButton}
                      >
                        {downloadStates[booking.bookingId]?.downloading ? 'Downloading...' : 'Download ticket'}
                      </HeroButton>
                      {downloadStates[booking.bookingId]?.error && (
                        <p className={styles.downloadError} role="alert">
                          {downloadStates[booking.bookingId].error}
                        </p>
                      )}
                    </>
                  )}
                </div>
                {view === 'upcoming' && !booking.bookingRef && <p className={styles.note}>No booking reference is available for this ticket.</p>}
              </li>
            ))}
          </ul>
        ) : <p className={styles.empty}>No {view === 'upcoming' ? 'upcoming' : 'historical'} bookings yet.</p>
      )}
    </div>
  );
}

function OverviewBookingsCard({
  account, bookings, posters, view, setView, setSelectedBooking, downloadTicketFile,
}) {
  return (
    <section className={styles.bookingsCard} aria-labelledby="bookings-heading">
      <div className={styles.cardHeader}>
        <Heading level={2} variant="accountCardTitle" id="bookings-heading">My Bookings</Heading>
        <Link className={styles.panelAction} to="/account?tab=bookings">
          <span className={styles.panelActionIcon} aria-hidden="true">confirmation_number</span> View all bookings
        </Link>
      </div>
      <BookingListContent
        account={account}
        bookings={bookings}
        posters={posters}
        view={view}
        setSelectedBooking={setSelectedBooking}
        maxItems={3}
        downloadTicketFile={downloadTicketFile}
      />
    </section>
  );
}

function AllBookingsCard({
  account, bookings, posters, view, setView, setSelectedBooking, downloadTicketFile,
}) {
  return (
    <section className={styles.bookingsCard} aria-labelledby="bookings-heading">
      <div className={styles.cardHeader}>
        <Heading level={2} variant="accountCardTitle" id="bookings-heading">My Bookings</Heading>
      </div>
      <BookingViewControls view={view} setView={setView} />
      <BookingListContent
        account={account}
        bookings={bookings}
        posters={posters}
        view={view}
        setSelectedBooking={setSelectedBooking}
        downloadTicketFile={downloadTicketFile}
      />
    </section>
  );
}

export function Account({
  authClient = cognitoAuth,
  loadBookings = getAccountBookings,
  loadMovieDetail = getMovieDetail,
  downloadTicketFile = downloadTicket,
  onSignedOut,
} = {}) {
  const { config } = useConfig();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab = ['overview', 'bookings', 'settings'].includes(requestedTab) ? requestedTab : 'overview';
  const [account, setAccount] = useState({ status: 'loading' });
  const [view, setView] = useState('upcoming');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [posters, setPosters] = useState({});
  const [now, setNow] = useState(() => Date.now());
  const closeTicket = useCallback(() => setSelectedBooking(null), []);

  useEffect(() => {
    let timer;
    function updateClock() {
      const currentTime = Date.now();
      setNow(currentTime);
      window.clearTimeout(timer);
      timer = window.setTimeout(updateClock, 60_000 - (currentTime % 60_000));
    }

    timer = window.setTimeout(updateClock, 60_000 - (Date.now() % 60_000));
    document.addEventListener('visibilitychange', updateClock);
    window.addEventListener('focus', updateClock);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', updateClock);
      window.removeEventListener('focus', updateClock);
    };
  }, []);

  useEffect(() => {
    document.title = 'Blockbuster Theatre - Account';
    let active = true;
    let requestId = 0;
    let controller;

    async function loadAccount() {
      const currentRequest = ++requestId;
      controller?.abort();
      controller = new AbortController();
      const requestController = controller;
      setSelectedBooking(null);
      setPosters({});
      setAccount({ status: 'loading' });
      try {
        const session = await authClient.fetchAuthSession();
        if (!active || currentRequest !== requestId) return;
        const accessToken = session.tokens?.accessToken?.toString();
        if (!accessToken) {
          setAccount({ status: 'signed-out' });
          return;
        }
        const profile = getProfile(session);
        setAccount({ status: 'bookings-loading', profile });
        const bookings = await loadBookings(requestController.signal);
        if (!active || currentRequest !== requestId) return;
        const movieIds = [...new Set(bookings.map((booking) => booking.movieId).filter(Boolean))];
        const posterEntries = await Promise.all(movieIds.map(async (movieId) => {
          try {
            const movie = await loadMovieDetail(movieId, requestController.signal);
            if (typeof movie.poster !== 'string') {
              throw new Error('The movie service returned an invalid poster URL.');
            }
            if (movie.poster) {
              await loadPosterImage(getPosterUrl(movie.poster, 'w185') || movie.poster, requestController.signal);
              return [movieId, movie.poster];
            }
          } catch (error) {
            if (!requestController.signal.aborted) {
              console.warn('Unable to load booking poster.', { movieId, error });
            }
          }
          return null;
        }));
        if (!active || currentRequest !== requestId) return;
        setPosters(Object.fromEntries(posterEntries.filter(Boolean)));
        setAccount({ status: 'ready', profile, bookings });
      } catch (error) {
        if (!active || currentRequest !== requestId || error.name === 'AbortError') return;
        console.error('Unable to load account details.', error);
        setAccount((previous) => ({
          status: previous.status === 'bookings-loading' ? 'bookings-error' : 'error',
          profile: previous.profile,
        }));
      }
    }

    loadAccount();
    window.addEventListener(COGNITO_AUTH_STATE_CHANGE_EVENT, loadAccount);
    return () => {
      active = false;
      controller?.abort();
      window.removeEventListener(COGNITO_AUTH_STATE_CHANGE_EVENT, loadAccount);
    };
  }, [authClient, loadBookings, loadMovieDetail]);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError('');
    try {
      await authClient.signOut();
    } catch (error) {
      console.error('Unable to sign out.', error);
      setSignOutError('Could not log out. Please try again.');
      return;
    } finally {
      setSigningOut(false);
    }
    window.dispatchEvent(new window.CustomEvent(COGNITO_AUTH_STATE_CHANGE_EVENT, {
      detail: { toastMessage: 'Logged out successfully.' },
    }));
    if (onSignedOut) onSignedOut();
    else navigate('/login', { replace: true });
  }

  const signedIn = ['ready', 'bookings-loading', 'bookings-error'].includes(account.status);
  const cutoff = theatreCutoff(now);
  const isUpcoming = (booking) => `${booking.date} ${booking.time}` > cutoff;
  const bookings = (account.bookings ?? [])
    .filter((booking) => view === 'upcoming' ? isUpcoming(booking) : !isUpcoming(booking))
    .sort((a, b) => {
      const order = `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
      return view === 'upcoming' ? order : -order;
    });

  if (account.status === 'signed-out') return <Navigate to="/login" replace />;

  return (
    <Layout className={styles.root} current="account">
      <section className={styles.page} aria-labelledby="account-heading">
        <div className={styles.heading}>
          <div className={styles.titleRow}>
            <Heading level={1} variant="accountTitle" id="account-heading">My Account</Heading>
            {signedIn && (
              <HeroButton
                variant="secondary"
                shape="pill"
                disabled={signingOut}
                onClick={handleSignOut}
              >
                {signingOut ? 'Logging out...' : 'Log out'}
              </HeroButton>
            )}
          </div>
        </div>
        {signedIn && (
          <nav className={styles.tabs} aria-label="Account sections">
            {[
              ['overview', 'Overview'],
              ['bookings', 'My Bookings'],
              ['settings', 'Account Settings'],
            ].map(([tab, label]) => (
              <Link
                key={tab}
                to={`/account?tab=${tab}`}
                className={styles.tab}
                aria-current={activeTab === tab ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  setSearchParams({ tab });
                }}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        {signOutError && <p role="alert" className={styles.error}>{signOutError}</p>}
        {account.status === 'loading' && <p role="status">Checking sign-in status...</p>}
        {account.status === 'signed-out' && <p>Please <Link to="/login">log in</Link> to view your account.</p>}
        {account.status === 'error' && <p role="alert" className={styles.error}>Could not check your account. Please refresh and try again.</p>}
        {signedIn && (
          activeTab === 'overview' ? (
            <div className={styles.columns}>
              <Profile profile={account.profile} />
              <OverviewBookingsCard
                account={account}
                bookings={bookings}
                posters={posters}
                view={view}
                setView={setView}
                setSelectedBooking={setSelectedBooking}
                downloadTicketFile={downloadTicketFile}
              />
            </div>
          ) : activeTab === 'bookings' ? (
            <div className={styles.fullWidth}>
              <AllBookingsCard
                account={account}
                bookings={bookings}
                posters={posters}
                view={view}
                setView={setView}
                setSelectedBooking={setSelectedBooking}
                downloadTicketFile={downloadTicketFile}
              />
            </div>
          ) : (
            <div className={styles.settings}>
              <SecuritySettings />
            </div>
          )
        )}
        {signedIn && selectedBooking && (
          <TicketModal booking={selectedBooking} onClose={closeTicket} showQRCode={isUpcoming(selectedBooking)} />
        )}
      </section>
    </Layout>
  );
}
