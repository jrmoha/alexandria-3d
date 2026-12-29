/** Required by the map data licenses. Keep it visible at all times. */
export function Attribution() {
  return (
    <p className="attribution">
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
      {' · Heights and some buildings: '}
      <a href="https://sites.research.google/gr/open-buildings/" target="_blank" rel="noreferrer">Google Open Buildings</a>
      {' ('}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
      {', changed) · Some shops: '}
      <a href="https://docs.overturemaps.org/attribution" target="_blank" rel="noreferrer">Overture Maps</a>
    </p>
  );
}
