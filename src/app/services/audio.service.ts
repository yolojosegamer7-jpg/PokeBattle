import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AudioService {

  constructor() { }

  // Aquí agregaremos la lógica de reproducción muy pronto
  playMusic(type: 'menu' | 'battle'): void {
    console.log(`Reproduciendo música: ${type}`);
  }

  playHover(): void {
    console.log('Efecto de sonido: Hover');
  }

  playClick(): void {
    console.log('Efecto de sonido: Click');
  }
}
