import { Link } from 'react-router-dom';
import { CollectionArtwork } from './CollectionArtwork';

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
        />
      </div>
      <div className="collection-card-content">
        <h2>{collection.collectionName}</h2>
        <p>{collection.description || 'Description unavailable.'}</p>
      </div>
    </Link>
  );
}
