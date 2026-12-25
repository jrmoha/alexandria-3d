import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { distToLine, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { shoreEdges } from '../scene/shore.ts';
import { pose } from '../state/pose.ts';
import { useSound } from '../state/sound.ts';
import { tramNow } from './shared.ts';

/** Everything is made in the browser from noise and tones, so there are no sound files. */
function createMixer() {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);

  const noise = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const layer = (frequency: number, swell: number, rate: number) => {
    const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency });
    const breathe = new GainNode(context, { gain: 1 - swell });
    const slow = new OscillatorNode(context, { frequency: rate });
    const depth = new GainNode(context, { gain: swell });
    const volume = new GainNode(context, { gain: 0 });
    slow.connect(depth).connect(breathe.gain);
    source.connect(filter).connect(breathe).connect(volume).connect(master);
    source.start();
    slow.start();
    return volume.gain;
  };
  const sea = layer(650, 0.45, 0.13);
  const city = layer(170, 0.12, 0.07);

  const tone = (frequency: number, type: OscillatorType, volume: number, from: number, length: number) => {
    const wave = new OscillatorNode(context, { frequency, type });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, from);
    gain.gain.linearRampToValueAtTime(volume, from + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, from + length);
    wave.connect(gain).connect(master);
    wave.start(from);
    wave.stop(from + length);
  };
  const to = (gain: AudioParam, value: number) => gain.setTargetAtTime(value, context.currentTime, 0.4);
  return {
    context,
    setOn: (on: boolean) => to(master.gain, on ? 0.8 : 0),
    setPlace: (seaLevel: number, cityLevel: number) => {
      to(sea, seaLevel);
      to(city, cityLevel);
    },
    bell: (volume: number) => {
      for (const at of [0, 0.38]) {
        [1, 2.76, 5.4].forEach((k, i) => tone(1180 * k, 'sine', (volume * 0.22) / (i + 1), context.currentTime + at, 1.1 / (i + 1)));
      }
    },
    horn: (volume: number) => {
      for (const f of [415, 520]) tone(f, 'square', volume * 0.035, context.currentTime, 0.28);
    },
  };
}

/** Waves near the sea, city noise near the big roads, distant horns, and the tram bell when it leaves. */
export function Sound({ area }: { area: Area }) {
  const on = useSound((s) => s.on);
  const mixer = useRef<ReturnType<typeof createMixer> | null>(null);
  const wait = useRef(0);
  const nextHorn = useRef(8);
  const wasMoving = useRef(false);
  const { shore, roads } = useMemo(
    () => ({ shore: shoreEdges(area).map((e): Pt[] => [e.a, e.b]), roads: area.streets.filter((s) => s.kind === 'major').map((s) => s.line) }),
    [area],
  );

  // Browsers only allow sound after a click or a key press.
  useEffect(() => {
    const start = () => {
      mixer.current ??= createMixer();
      void mixer.current.context.resume();
      mixer.current.setOn(useSound.getState().on);
    };
    window.addEventListener('pointerdown', start, { once: true });
    window.addEventListener('keydown', start, { once: true });
    return () => {
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
      void mixer.current?.context.close();
      mixer.current = null;
    };
  }, []);
  useEffect(() => {
    mixer.current?.setOn(on);
  }, [on]);

  useFrame((_, delta) => {
    wait.current -= delta;
    if (wait.current > 0 || !mixer.current) return;
    wait.current = 0.25;
    const here: Pt = [pose.x, pose.z];
    const near = (lines: Pt[][], reach: number) =>
      Math.max(0, 1 - Math.min(reach, ...lines.map((l) => distToLine(here, l))) / reach) ** 2;
    mixer.current.setPlace(near(shore, 120) * 0.5, 0.12 + near(roads, 80) * 0.4);
    if (tramNow.moving && !wasMoving.current) {
      const far = Math.min(...tramNow.cars.map((c) => Math.hypot(c[0] - here[0], c[1] - here[1])));
      if (far < 150) mixer.current.bell((1 - far / 150) ** 2);
    }
    wasMoving.current = tramNow.moving;
    nextHorn.current -= 0.25;
    if (nextHorn.current < 0) {
      nextHorn.current = 7 + Math.random() * 16;
      mixer.current.horn(0.3 + Math.random() * 0.7);
    }
  });
  return null;
}
