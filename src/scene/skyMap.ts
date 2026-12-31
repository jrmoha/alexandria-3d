import { BackSide, type Color, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, type WebGLRenderer } from 'three';
import { NOISE, SKY } from './glsl.ts';
import { sky } from './skyLight.ts';

/**
 * Draws the sky all around into a small picture that lights `scene`. The sun itself is left out,
 * because the light in Lighting.tsx stands for it, and below the horizon is the ground.
 */
export function skyMap(gl: WebGLRenderer, scene: Scene): { draw: (ground: Color, strength: number) => void; dispose: () => void } {
  const generator = new PMREMGenerator(gl);
  const ground: { value: Color | null } = { value: null };
  const ball = new SphereGeometry(10, 32, 16);
  const material = new ShaderMaterial({
    uniforms: { ...sky, uGround: ground },
    side: BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uGround;
      uniform float uGlow;
      ${NOISE}
      ${SKY}
      void main() {
        vec3 dir = normalize(vDir);
        vec3 above = skyToward(dir, vec3(0.0));
        // On its way into a street the light also meets walls and dust, which take out most of the blue.
        above = mix(above, vec3(dot(above, vec3(0.2126, 0.7152, 0.0722))), 0.72 - 0.25 * abs(uGlow));
        // While the sun sits on the horizon it has no strength as a light, but the sky around it still shines on the walls that face it.
        float facing = max(dir.x * sign(uGlow), 0.0) / max(length(dir.xz), 0.001);
        above += uHorizon * vec3(1.15, 0.85, 0.6) * abs(uGlow) * 4.0 * facing * facing * (1.0 - smoothstep(0.1, 0.7, dir.y));
        // Lit streets shine up at whatever hangs over them. It comes from right below, so walls get little of it.
        vec3 below = uGround + vec3(1.0, 0.78, 0.52) * 0.045 * uNight * smoothstep(0.6, 0.8, -dir.y);
        gl_FragColor = vec4(mix(below, above, smoothstep(-0.03, 0.03, dir.y)), 1.0);
      }`,
  });
  const world = new Scene();
  world.add(new Mesh(ball, material));
  let last: ReturnType<PMREMGenerator['fromScene']> | null = null;
  return {
    draw(color, strength) {
      ground.value = color;
      const next = generator.fromScene(world, 0, 0.1, 20);
      scene.environment = next.texture;
      scene.environmentIntensity = strength;
      last?.dispose();
      last = next;
    },
    dispose() {
      scene.environment = null;
      last?.dispose();
      generator.dispose();
      ball.dispose();
      material.dispose();
    },
  };
}
