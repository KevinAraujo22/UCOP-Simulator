import { ScreenOrientation } from '@capacitor/screen-orientation';

/** Modo de jogo da ficha: deita a tela; ao sair, volta a seguir o celular. */
export function setOrientation(o: 'landscape' | 'free'): void {
  const p = o === 'landscape' ? ScreenOrientation.lock({ orientation: 'landscape' }) : ScreenOrientation.unlock();
  p.catch((err) => console.warn('[ucop] rotação da tela', err));
}
