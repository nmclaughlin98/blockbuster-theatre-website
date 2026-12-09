import styles from './NowShowing.module.css';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MovieGrid } from '../../components/MoviePoster';
import {
    ElementButton,
    HeroButton,
    Input,
    Layout,
    SectionHeader,
    Select,
} from '../../components';
import { ChevronRightIcon } from '../../components/Button/icons';
import { CollectionsView } from '../Collections/Collections';
import { NowShowingSkeleton } from './NowShowingSkeleton';
import { NowShowingSwitch } from './NowShowingSwitch';
import { useCollections } from '../Collections/useCollections';
import { retrieveMovies } from '../../utils/retrieve-movies';

function getMovieGenres(movie) {
    return [...(Array.isArray(movie.genres) ? movie.genres : []), movie.genre]
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean);
}

function MovieFilters({ genres, search, sort, genre, onSearch, onSort, onGenre }) {
    return (
        <div className="genre-filter-container">
            <div className="movie-filter-controls">
                <div className="search-wrapper">
                    <svg className="search-icon" viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="11" cy="11" r="5" />
                        <path d="m16 16 4 4" />
                    </svg>
                    <label htmlFor="movie-search-input">Search by movie title:</label>
                    <Input
                        variant="searchInput"
                        id="movie-search-input"
                        value={search}
                        onChange={(event) => onSearch(event.target.value)}
                        placeholder="Enter a movie title..."
                    />
                </div>
                <div className="sort-wrapper">
                    <label htmlFor="movie-sort-select">Sort movies:</label>
                    <Select
                        variant="nowShowingSort"
                        id="movie-sort-select"
                        value={sort}
                        onChange={(event) => onSort(event.target.value)}
                    >
                        <option value="title-asc">Alphabetical (A–Z)</option>
                        <option value="title-desc">Alphabetical (Z–A)</option>
                        <option value="score-desc">Popularity / score (highest first)</option>
                        <option value="score-asc">Popularity / score (lowest first)</option>
                    </Select>
                </div>
            </div>
            <div className="genre-tabs">
                {genres.map((item) => (
                    <ElementButton
                        variant="genreChip"
                        className="genre-chip"
                        key={item}
                        type="button"
                        aria-pressed={genre === item}
                        onClick={() => onGenre(item)}
                    >
                        {item === 'all' ? 'All Genres' : item === 'Science Fiction' ? 'Sci-Fi' : item[0].toUpperCase() + item.slice(1)}
                    </ElementButton>
                ))}
            </div>
        </div>
    );
}

export function NowShowing({ initialView }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedView = initialView || searchParams.get('view');
    const [view, setView] = useState(requestedView === 'collections' ? 'collections' : 'movies');
    useEffect(() => {
        document.title = `Blockbuster Theatre - ${view === 'collections' ? 'Collections' : 'Now Showing'}`;
    }, [view]);

    const { movies, loading, error } = retrieveMovies();
    const collectionState = useCollections(true);
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState('title-asc');
    const [genre, setGenre] = useState('all');

    const genres = useMemo(() => [
        'all',
        ...[...new Set(
            movies
                .filter((movie) => movie.visible !== false && movie.isComingSoon !== true)
                .flatMap(getMovieGenres)
        )].sort((a, b) => a.localeCompare(b)),
    ], [movies]);

    const pageLoading = loading || !collectionState.initialLoadComplete;

    function changeView(nextView) {
        setView(nextView);
        const nextSearchParams = new URLSearchParams(searchParams);
        if (nextView === 'collections') nextSearchParams.set('view', 'collections');
        else nextSearchParams.delete('view');
        setSearchParams(nextSearchParams, { replace: true });
    }

    const filtered = useMemo(() => {
        const result = movies.filter((movie) => (
            movie.visible !== false
            && movie.isComingSoon !== true
            && movie.title.toLowerCase().includes(search.toLowerCase())
            && (genre === 'all' || getMovieGenres(movie).includes(genre))
        ));

        return result.sort((a, b) => {
            if (sort.startsWith('title')) {
                return a.title.localeCompare(b.title) * (sort.endsWith('desc') ? -1 : 1);
            }

            return sort.endsWith('desc')
                ? (b.score ?? 0) - (a.score ?? 0)
                : (a.score ?? 0) - (b.score ?? 0);
        });
    }, [movies, search, sort, genre]);

    if (pageLoading) {
        return (
            <Layout className={styles.root} current="now" loading>
                <NowShowingSkeleton view={view} />
            </Layout>
        );
    }

    return (
        <Layout className={styles.root} current="now">
            <section className="movie-poster">
                <SectionHeader
                    title={view === 'movies' ? 'Now Showing' : 'Collections'}
                    description={view === 'movies'
                        ? 'Select a movie to view synopsis, showtimes, and book reserved luxury seats.'
                        : 'Discover connected stories and films gathered together.'}
                >
                    {view === 'movies' && (
                        <HeroButton as={Link} to="/timetable" variant="glass" rightIcon={<ChevronRightIcon />}>
                            View Timetable
                        </HeroButton>
                    )}
                </SectionHeader>
                <NowShowingSwitch current={view} onChange={changeView} />
                <div
                    className="now-showing-view"
                    data-view={view}
                    key={view}
                    role="region"
                    aria-label={view === 'movies' ? 'Now showing movies' : 'Movie collections'}
                >
                    {view === 'movies'
                        ? error
                            ? <p className="collection-message" role="alert">Movie listings are temporarily unavailable.</p>
                            : <>
                                <MovieFilters
                                    genres={genres}
                                    search={search}
                                    sort={sort}
                                    genre={genre}
                                    onSearch={setSearch}
                                    onSort={setSort}
                                    onGenre={setGenre}
                                />
                                <MovieGrid movies={filtered} />
                            </>
                        : <CollectionsView
                            collections={collectionState.collections}
                            loading={collectionState.loading}
                            error={collectionState.error}
                            onRetry={collectionState.retry}
                        />}
                </div>
            </section>
        </Layout>
    );
}
