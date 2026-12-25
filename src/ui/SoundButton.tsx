import { useEffect } from 'react';
import { useSound } from '../state/sound.ts';

/** Sound on or off, also with the M key while the mouse is captured. */
export function SoundButton() {
  const { on, toggle } = useSound();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) toggle();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [toggle]);
  return (
    <button type="button" className="sound" onClick={(e) => { toggle(); e.currentTarget.blur(); }}>
      Sound: {on ? 'on' : 'off'} (M)
    </button>
  );
}
