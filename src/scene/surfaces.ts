import { LinearSRGBColorSpace, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader } from 'three';

/** Repeating CC0 surfaces from Poly Haven. See docs/decisions/003-real-facades.md. */
type Surface = 'plaster' | 'peeling' | 'peeling-relief' | 'asphalt' | 'asphalt-relief' | 'grass';

const cache = new Map<Surface, { value: Texture }>();

/** A shader uniform holding the surface. Tests have no page to load images into, so they get an empty one. */
export function surface(name: Surface): { value: Texture } {
  const known = cache.get(name);
  if (known) return known;
  const texture = globalThis.document
    ? new TextureLoader().load(`${import.meta.env.BASE_URL}textures/${name}.webp`, () => {
      loaded.value = Math.min(1, loaded.value + 1 / cache.size);
    })
    : new Texture();
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = name.endsWith('relief') ? LinearSRGBColorSpace : SRGBColorSpace;
  const uniform = { value: texture };
  cache.set(name, uniform);
  return uniform;
}

/** 0 until the images have arrived, so nothing turns black while they load. */
export const loaded = { value: 0 };
