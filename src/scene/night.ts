/** 0 by day, 1 at night. A shader uniform shared by windows, lamps and the tram. */
export const night = { value: 0 };

/** In the dark the eye sees little green, and lamps have little of it to give. For anything that grows. Needs uNight. */
export const PALE_AT_NIGHT = 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.0, 0.98, 0.8), 0.6 * uNight);';
