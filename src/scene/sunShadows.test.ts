import { ShaderChunk } from 'three';
import { expect, test } from 'vitest';
import { blendSunShadows, pictureFor } from './sunShadows.ts';

test('one picture is drawn per frame, and both get their turn', () => {
  const turns = Array.from({ length: 8 }, (_, i) => pictureFor(i));
  expect(turns).toEqual(['far', 'near', 'near', 'near', 'far', 'near', 'near', 'near']);
});

test('the shader of this three.js version can be changed, once', () => {
  const chunks = { lights_fragment_begin: ShaderChunk.lights_fragment_begin, shadowmap_pars_fragment: ShaderChunk.shadowmap_pars_fragment };
  blendSunShadows(chunks);
  expect(chunks.lights_fragment_begin).toContain('blendedSunlight()');
  const once = { ...chunks };
  blendSunShadows(chunks);
  expect(chunks).toEqual(once);
});

test('another three.js version is noticed', () => {
  expect(() => blendSunShadows({ lights_fragment_begin: '', shadowmap_pars_fragment: '' })).toThrow('three.js');
});
