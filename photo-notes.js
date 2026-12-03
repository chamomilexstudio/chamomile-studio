/* A quiet daily discovery, drawn exclusively from the existing public gallery. */
(() => {
  const note = document.querySelector('[data-little-thing]');
  if (!note) return;
  const photos = [
    ['assets/images/web/Duck.webp', 'Duck'],
    ['assets/images/web/Phrog.webp', 'Frog'],
    ['assets/images/web/gas-station-cat.webp', 'Gas station cat'],
    ['assets/images/web/water.webp', 'Water'],
    ['assets/images/web/Kitty.webp', 'Kitten']
  ];
  const day = Math.floor(Date.now() / 86400000);
  const [src, caption] = photos[day % photos.length];
  const image = note.querySelector('img');
  const text = note.querySelector('figcaption');
  image.src = src;
  image.alt = caption;
  text.textContent = caption + ' · a little thing from the gallery';
})();
