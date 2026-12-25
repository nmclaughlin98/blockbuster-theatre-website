import { CollectionArtwork } from './CollectionArtwork';
import { Heading } from '../../components';
import { PosterCard } from '../../components/MoviePoster/PosterCard';

export function CollectionCard({ collection }) {
  return (
    <PosterCard
      variant="collection"
      to={`/collection/${encodeURIComponent(collection.collectionId)}`}
      label={`View ${collection.collectionName} collection`}
    >
      <div className="collection-card-artwork">
        <CollectionArtwork
          collection={collection}
          className="collection-card-image"
          alt={`${collection.collectionName} collection artwork`}
          loading="lazy"
        />
      </div>
      <div className="collection-card-content">
        <Heading level={2} variant="collectionCardTitle">{collection.collectionName}</Heading>
        <p>{collection.description || 'Description unavailable.'}</p>
      </div>
    </PosterCard>
  );
}
