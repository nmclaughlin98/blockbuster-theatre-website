import { Link } from 'react-router-dom';
import { CollectionArtwork } from './CollectionArtwork';
import { Heading } from '../../components';

function formatLastUpdated(value) {
  if (!value) return null;

  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(value));
}

export function CollectionCard({ collection }) {
  const lastUpdated = formatLastUpdated(collection.lastUpdated);

  return (
    <Link
      className="collection-card"
      to={`/collection/${encodeURIComponent(collection.collectionId)}`}
      aria-label={`View ${collection.collectionName} collection`}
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
    </Link>
  );
}
