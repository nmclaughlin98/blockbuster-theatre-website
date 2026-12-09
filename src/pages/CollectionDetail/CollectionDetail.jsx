import styles from './CollectionDetail.module.css';
import { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MovieGrid } from '../../components/MoviePoster';
import { HeroButton, Heading, Layout, SectionHeader } from '../../components';
import { ChevronLeftIcon } from '../../components/Button/icons';
import { CollectionArtwork } from '../Collections/CollectionArtwork';
import { sortMoviesByReleaseDate } from '../Collections/collectionSort';
import { useCollection } from '../Collections/useCollection';
import { CollectionDetailSkeleton } from './CollectionDetailSkeleton';

export function CollectionDetail() {
  const { collectionId = '' } = useParams();
  const { collection, movies, loading, error } = useCollection(collectionId);
  const orderedMovies = useMemo(() => sortMoviesByReleaseDate(movies), [movies]);

  useEffect(() => {
    document.title = `Blockbuster Theatre - ${collection?.collectionName || 'Collections'}`;
  }, [collection?.collectionName]);

  if (loading) {
    return (
      <Layout className={styles.root} current="now" loading>
        <CollectionDetailSkeleton />
      </Layout>
    );
  }

  return (
    <Layout className={styles.root} current="now">
      {!collectionId || error ? (
        <section className="collection-empty-state">
          <div className="collection-content">
            <Heading level={1} variant="collectionEmptyTitle">
              {collectionId ? 'Collection unavailable' : 'No collection selected'}
            </Heading>
            <p role={error ? 'alert' : undefined}>
              {error?.message || 'Choose a collection from the Collections tab in Now Showing.'}
            </p>
            <HeroButton as={Link} to="/now-showing?view=collections" direction="previous" variant="glass">
              Back to Collections
            </HeroButton>
          </div>
        </section>
      ) : (
        <>
          <section className="collection-detail-hero" aria-labelledby="collection-title">
            <CollectionArtwork
              collection={collection}
              className="collection-detail-image"
              alt={`${collection.collectionName} collection artwork`}
            />
            <div className="collection-hero-content">
              <p className="collection-eyebrow">Film Collection</p>
              <Heading level={1} variant="collectionHeroTitle" id="collection-title">
                {collection.collectionName}
              </Heading>
              {collection.description && <p>{collection.description}</p>}
            </div>
          </section>
          <section className="collection-movies">
            <div className="collection-content">
              <HeroButton
                to="/now-showing?view=collections"
                as={Link}
                variant="glass"
                leftIcon={<ChevronLeftIcon />}
                className={styles.backToCollectionsButton}
              >
                Back to Collections
              </HeroButton>
              <SectionHeader
                title="Films in this collection"
                description={`${movies.length} ${movies.length === 1 ? 'film' : 'films'} available`}
                headingLevel={2}
              />
              {movies.length
                ? <MovieGrid movies={orderedMovies} />
                : <p className="collection-message">
                  {collection.movieIds.length
                    ? 'Movies in this collection are not yet available in the catalogue.'
                    : 'This collection does not contain any movies.'}
                </p>}
            </div>
          </section>
        </>
      )}
    </Layout>
  );
}
