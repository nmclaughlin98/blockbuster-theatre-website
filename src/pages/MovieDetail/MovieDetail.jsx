import styles from './MovieDetail.module.css';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Countdown, movieSlug } from '../../components/MoviePoster/index.js';
import {
    asset,
    HeroButton,
    Heading,
    Layout,
    SectionHeader,
    ShowtimeChip,
    TrailerModal,
} from '../../components';
import { createBookingHref } from '../shared/showtimeNavigation';
import { getUpcomingScreeningDates, isShowtimeIdForDate } from '../../api/booking-api.js';
import { useMovieDetail } from './useMovieDetail';
import { MovieDetailSkeleton } from './MovieDetailSkeleton.jsx';
import { useConfig } from '../../context/ConfigContext';

function formatPeople(people) {
    if (Array.isArray(people))
        return people.map((person) => String(person).trim()).filter(Boolean);
    if (typeof people === 'string')
        return people.split(',').map((person) => person.trim()).filter(Boolean);
    return [];
}

function formatReleaseDate(value) {
    if (!value) return 'Release date unavailable';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// Helper function to build TMDB URLs dynamically if using TMDB image paths
const getTmdbUrl = (url, size) => {
    if (!url) return '';
    return url.replace(/\/w\d+\/|\/original\//, `/${size}/`);
};

function MovieHero({ movie }) {
    const directors = formatPeople(movie.director);
    const cast = formatPeople(movie.starring);
    const rating = typeof movie.rating === 'string' ? movie.rating.toUpperCase() : '';

    // Pick the primary image source
    const heroImage = movie.still || movie.largeStill || movie.poster;

    // Build the responsive srcset dynamically if it's a TMDB image URL
    const isTmdb = heroImage?.includes('image.tmdb.org');
    const srcSet = isTmdb
        ? `${getTmdbUrl(heroImage, 'w780')} 780w,
           ${getTmdbUrl(heroImage, 'w1280')} 1280w,
           ${getTmdbUrl(heroImage, 'original')} 1920w`
        : undefined;

    return (
        <section className="movie-still">
            <img
                className="still"
                src={heroImage}
                srcSet={srcSet}
                sizes="(max-width: 768px) 100vw, 1200px"
                alt={movie.title ? `${movie.title} Hero Still` : ''}
            />
            <div className="movie-detail-caption">
                <Heading level={1} variant="movieDetailTitle">{movie.title}</Heading>
                <div className="rating-container">
                    {rating && (
                        <img className="rating-movies" src={asset(`assets/images/ratings/${rating}.svg`)}
                            alt={`${rating} age rating`} />
                    )}
                    <div className="runtime-movies"><strong>Run
                        Time:</strong> {movie.runtime ? `${movie.runtime} mins` : 'TBD'}</div>
                </div>
                <div className="movie-detail-meta">
                    <p>
                        <strong>{directors.length === 1 ? 'Director' : 'Directors'}:</strong> {directors.join(', ') || 'Unknown'}
                    </p>
                    {cast.length > 0 && <p><strong>Starring:</strong> {cast.join(', ')}</p>}
                    <p><strong>Release Date:</strong> {formatReleaseDate(movie.releaseDate)}</p>
                </div>
            </div>
        </section>
    );
}

function groupShowtimesByDate(showtimes) {
    const groups = {};
    for (const slots of Object.values(showtimes || {})) {
        if (!Array.isArray(slots)) continue;
        for (const slot of slots) {
            if (!isShowtimeIdForDate(slot?.showtimeId, slot?.date)) continue;
            (groups[slot.date] ||= []).push(slot);
        }
    }
    return Object.entries(groups).sort(([first], [second]) => first.localeCompare(second));
}

function ShowtimeSchedule({ showtimes, selectedShowtime, onSelectTime, bookingHref }) {
    const { config } = useConfig();
    const { bookingEnabled } = config.features;

    function handleDisabledBookingClick(event) {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent('blockbuster:toast', {
            detail: { message: 'Booking is currently disabled.', type: 'error' },
        }));
    }

    return (
        <aside className="col col-1-3 showtimes-schedule">
            <h1>Show Times:</h1>
            {showtimes.length > 0 ? showtimes.map(([date, times]) => (
                <div className="showtime-day" key={date}>
                    <h2 className="day-of-week">{new Intl.DateTimeFormat('en-GB', {
                        weekday: 'long', timeZone: 'UTC',
                    }).format(new Date(`${date}T00:00:00Z`))}</h2>
                    <div className="show-time-list">
                        {times.map((slot) => (
                            <ShowtimeChip
                                className="detail-showtime-chip"
                                active={bookingEnabled && selectedShowtime?.showtimeId === slot.showtimeId}
                                key={slot.showtimeId}
                                onClick={() => (
                                    bookingEnabled
                                        ? onSelectTime(slot)
                                        : window.dispatchEvent(new CustomEvent('blockbuster:toast', {
                                            detail: { message: 'Booking is currently disabled.', type: 'error' },
                                        }))
                                )}
                                time={slot.time}
                                screen={slot.screen}
                            />
                        ))}
                    </div>
                </div>
            )) : <p>No showtimes available.</p>}
            <br />
            <HeroButton
                as={Link}
                variant={['primary', 'movieDetailBookNow']}
                to={bookingHref}
                aria-disabled={!bookingEnabled}
                onClick={!bookingEnabled ? handleDisabledBookingClick : undefined}
            >
                Book Now
            </HeroButton>
        </aside>
    );
}

function MovieContent({ movie, comingSoon }) {
    const [query] = useSearchParams();
    const [selectedDate, setSelectedDate] = useState(() => query.get('date') || '');
    const [selectedShowtimeId, setSelectedShowtimeId] = useState(() => query.get('showtimeId') || '');
    const [trailerUrl, setTrailerUrl] = useState('');
    const [selectedTime, setSelectedTime] = useState(() => query.get('time') || '');
    const movieIdentifier = movieSlug(movie);
    const movieBookingUrl = `/book-now?movie=${encodeURIComponent(movieIdentifier)}`;
    const showtimes = groupShowtimesByDate(movie.showtimes);
    const selectedShowtime = showtimes.flatMap(([, slots]) => slots).find((slot) => (
        selectedShowtimeId
            ? slot.showtimeId === selectedShowtimeId && (!selectedDate || slot.date === selectedDate)
            : selectedDate && slot.date === selectedDate && slot.time === selectedTime
    ));
    const bookingHref = selectedShowtime
        ? createBookingHref(
            '/book-now',
            movieIdentifier,
            selectedShowtime.date,
            selectedShowtime,
        )
        : movieBookingUrl;
    const synopsis = typeof movie.synopsis === 'string' ? movie.synopsis.split('\n').filter(Boolean) : [];

    useEffect(() => {
        document.title = `Blockbuster Theatre - ${movie.title}`;
    }, [movie.title]);

    function selectTime(showtime) {
        setSelectedTime(showtime.time);
        setSelectedDate(showtime.date);
        setSelectedShowtimeId(showtime.showtimeId);
    }

    return (
        <>
            <MovieHero movie={movie} />
            <section className="movie-page">
                <div className="col-no-border col-2-3">
                    <SectionHeader title="Synopsis" headingLevel={2} />
                    <div id="movie-synopsis">
                        {synopsis.length > 0
                            ? synopsis.map((paragraph, index) => <p
                                key={`${index}-${paragraph}`}>{paragraph}</p>)
                            : <p>Synopsis unavailable.</p>}
                    </div>
                    <div className="move-trailer"
                        aria-label={`${movie.title} ${movie.trailer ? 'trailer' : 'still'}`}>
                        {movie.trailer ? (
                            <div className={styles.trailerLauncher}>
                                <iframe
                                    className="trailer-media"
                                    src={movie.trailer}
                                    title={`${movie.title} trailer preview`}
                                    aria-hidden="true"
                                    tabIndex="-1"
                                    referrerPolicy="strict-origin-when-cross-origin"
                                    allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                                    allowFullScreen
                                />
                                <HeroButton
                                    variant="movieTrailerLaunch"
                                    type="button"
                                    aria-label={`Watch ${movie.title} trailer`}
                                    onClick={() => setTrailerUrl(movie.trailer)}
                                >
                                </HeroButton>
                            </div>
                        ) : (
                            <img
                                className="trailer-media trailer-still"
                                src={movie.still || movie.largeStill || movie.poster || asset('assets/images/logo/png/logo-full.png')}
                                alt={`${movie.title} still`}
                            />
                        )}
                    </div>
                </div>
                {comingSoon ? (
                    <aside className="col col-1-3">
                        <Heading level={1} variant="movieDetailScheduleTitle">Coming Soon:</Heading>
                        <Countdown movie={movie} className="detail-countdown" />
                    </aside>
                ) : (
                    <ShowtimeSchedule
                        showtimes={showtimes}
                        selectedShowtime={selectedShowtime}
                        onSelectTime={selectTime}
                        bookingHref={bookingHref}
                    />
                )}
            </section>
            <TrailerModal
                url={trailerUrl}
                onClose={() => setTrailerUrl('')}
                title={`${movie.title} trailer`}
            />
        </>
    );
}

export function MovieDetail({ comingSoon = false }) {
    const { slug = '' } = useParams();
    const [screeningDates] = useState(() => getUpcomingScreeningDates());
    const { movie, loading, error } = useMovieDetail(slug, screeningDates);

    if (loading) {
        return (
            <Layout className={styles.root} loading>
                <MovieDetailSkeleton comingSoon={comingSoon} />
            </Layout>
        );
    }

    return (
        <Layout className={styles.root}>
            {error || !movie
                ? <p role="alert">Movie details are temporarily unavailable.</p>
                : <MovieContent movie={movie} comingSoon={comingSoon} />}
        </Layout>
    );
}
