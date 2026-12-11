import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { movieId, movieSlug } from '../MoviePoster';
import { HeroButton, Heading, TrailerModal } from '../../components';
import styles from './HeroCarousel.module.css';

const canHover = () =>
    typeof window !== 'undefined'
    && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export function HeroCarousel({ movies }) {
    const [index, setIndex] = useState(0);
    const [previousIndex, setPreviousIndex] = useState(null);
    const [slideDirection, setSlideDirection] = useState('right');
    const [isHoverPaused, setIsHoverPaused] = useState(false);
    const [isTouchPaused, setIsTouchPaused] = useState(false);
    const [trailerUrl, setTrailerUrl] = useState('');
    const [isReady, setIsReady] = useState(false);
    const swipeStart = useRef(null);

    useEffect(() => {
        const frame = window.requestAnimationFrame(() => setIsReady(true));
        return () => window.cancelAnimationFrame(frame);
    }, []);

    function handleBlurClick(e, action) {
        e.currentTarget.blur();
        if (action) action();
    }

    const changeSlide = useCallback((nextIndex, direction) => {
        if (nextIndex === index) return;
        setPreviousIndex(index);
        setSlideDirection(direction);
        setIndex(nextIndex);
        setIsTouchPaused(false);
    }, [index]);

    function handleSwipeStart(event) {
        if (
            event.pointerType !== 'touch'
            || (event.target instanceof Element && event.target.closest('a, button'))
        ) return;
        swipeStart.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function handleSwipeEnd(event) {
        const start = swipeStart.current;
        swipeStart.current = null;
        if (!start || event.pointerType !== 'touch') return;

        const deltaX = event.clientX - start.x;
        const deltaY = event.clientY - start.y;

        // Clean tap (no swipe) toggles pause on touch devices
        if (Math.abs(deltaX) < 10 && Math.abs(deltaY) < 10) {
            setIsTouchPaused((prev) => !prev);
            return;
        }

        if (Math.abs(deltaX) < 50 || Math.abs(deltaX) <= Math.abs(deltaY)) return;

        const direction = deltaX < 0 ? 'right' : 'left';
        const nextIndex = deltaX < 0
            ? (index + 1) % movies.length
            : (index - 1 + movies.length) % movies.length;
        changeSlide(nextIndex, direction);
    }

    if (!movies.length) return null;

    const activeMovie = movies[index];
    const paused = isHoverPaused || isTouchPaused || Boolean(trailerUrl);

    return (
        <>
            <div
                id="picturecarousel"
                className={styles.carousel}
            >
                <ol className={styles.indicators}>
                    {movies.map((item, itemIndex) => {
                        const isActive = itemIndex === index;
                        return (
                            <li
                                key={movieId(item)}
                                className={[
                                    isActive && styles.activeIndicator,
                                    isActive && paused && styles.pausedIndicator,
                                ].filter(Boolean).join(' ')}
                                onAnimationEnd={() => {
                                    if (isActive) {
                                        changeSlide((index + 1) % movies.length, 'right');
                                    }
                                }}
                            >
                                <button
                                    className={styles.indicatorButton}
                                    type="button"
                                    aria-label={`Go to slide ${itemIndex + 1}: ${item.title}`}
                                    aria-current={isActive ? 'true' : undefined}
                                    onClick={() => changeSlide(itemIndex, itemIndex > index ? 'right' : 'left')}
                                />
                            </li>
                        );
                    })}
                </ol>
                <div
                    className={`${styles.inner}${isReady ? ` ${styles.isReady}` : ''}`}
                    role="listbox"
                    onMouseEnter={() => { if (canHover()) setIsHoverPaused(true); }}
                    onMouseLeave={() => { if (canHover()) setIsHoverPaused(false); }}
                    onPointerDown={handleSwipeStart}
                    onPointerUp={handleSwipeEnd}
                    onPointerCancel={() => { swipeStart.current = null; }}
                >
                    {movies.map((movie, itemIndex) => {
                        const slideInClass = slideDirection === 'right' ? styles.slideInRight : styles.slideInLeft;
                        const slideOutClass = slideDirection === 'right' ? styles.slideOutLeft : styles.slideOutRight;

                        return (
                            <div
                                key={movieId(movie)}
                                className={[
                                    styles.item,
                                    itemIndex === index && styles.active,
                                    previousIndex !== null && itemIndex === index && slideInClass,
                                    previousIndex !== null && itemIndex === previousIndex && slideOutClass,
                                ].filter(Boolean).join(' ')}
                                aria-hidden={itemIndex !== index}
                            >
                                <img src={movie.largeStill || movie.still || movie.poster} alt={movie.title} />
                            </div>
                        );
                    })}
                    <div className={styles.overlay} aria-hidden="true" />
                    {activeMovie && (
                        <div key={movieId(activeMovie)} className={styles.caption}>
                            <Heading level={2} variant="heroCarouselTitle">{activeMovie.title}</Heading>
                            <p>{activeMovie.tagline}</p>
                            <div className={styles.actions}>
                                <HeroButton
                                    as={Link}
                                    variant={['primary', 'heroCarouselAction']}
                                    to={`/book-now?movie=${encodeURIComponent(movieSlug(activeMovie))}`}
                                    onClick={(e) => e.currentTarget.blur()}
                                >
                                    Book Tickets
                                </HeroButton>
                                {activeMovie.trailer && (
                                    <HeroButton
                                        variant={['primary', 'glass', 'heroCarouselAction']}
                                        type="button"
                                        onClick={(e) => handleBlurClick(e, () => setTrailerUrl(activeMovie.trailer))}
                                    >
                                        Watch Trailer
                                    </HeroButton>
                                )}
                                <HeroButton
                                    as={Link}
                                    variant={['primary', 'glass', 'heroCarouselAction']}
                                    to={`/movie/${encodeURIComponent(movieSlug(activeMovie))}`}
                                    onClick={(e) => e.currentTarget.blur()}
                                >
                                    More Info
                                </HeroButton>
                            </div>
                        </div>
                    )}
                </div>
                <HeroButton
                    className={`${styles.control} ${styles.controlLeft}`}
                    direction="previous"
                    iconOnly
                    aria-label="Previous slide"
                    onClick={(e) => handleBlurClick(e, () => changeSlide((index - 1 + movies.length) % movies.length, 'left'))}
                />
                <HeroButton
                    className={`${styles.control} ${styles.controlRight}`}
                    direction="next"
                    iconOnly
                    aria-label="Next slide"
                    onClick={(e) => handleBlurClick(e, () => changeSlide((index + 1) % movies.length, 'right'))}
                />
            </div>
            <TrailerModal url={trailerUrl} onClose={() => setTrailerUrl('')} />
        </>
    );
}
