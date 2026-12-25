export function CollectionArtwork({ collection, className, alt, loading }) {
  const imageUrl = collection.heroImageUrl || collection.posterUrl;
  if (!imageUrl) return null;

  const fallbackUrl = collection.heroImageUrl && collection.posterUrl
    ? collection.posterUrl
    : '';

  function handleError(event) {
    const image = event.currentTarget;
    if (fallbackUrl && image.getAttribute('src') !== fallbackUrl) {
      image.setAttribute('src', fallbackUrl);
    } else {
      image.remove();
    }
  }

  return <img className={className} src={imageUrl} alt={alt} loading={loading} onError={handleError} />;
}
