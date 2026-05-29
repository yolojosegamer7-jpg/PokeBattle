import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AudioService {
  private music = new Audio();
  private hoverSfx = new Audio('audio/hover.wav');
  private clickSfx = new Audio('audio/click.wav');

  constructor() {
    this.music.loop = true;
    this.music.volume = 0.3; // Volumen suave para la música de fondo
    this.hoverSfx.volume = 0.5;
    this.clickSfx.volume = 0.5;
  }

  /**
   * Reproduce música de fondo.
   * Si la música ya es la solicitada, no hace nada para evitar cortes.
   */
  playMusic(type: 'menu' | 'battle'): void {
    const newSrc = type === 'menu' ? 'audio/menu-bg.mp3' : 'audio/battle-bg.mp3';

    // Si la música ya está sonando, no la reiniciamos
    if (this.music.src.endsWith(newSrc) && !this.music.paused) {
      return;
    }

    this.music.src = newSrc;
    this.music.play().catch(err => console.warn("Audio bloqueado por el navegador hasta la primera interacción:", err));
  }

  /**
   * Detiene la música (útil para cuando entres en estados especiales)
   */
  stopMusic(): void {
    this.music.pause();
    this.music.currentTime = 0;
  }

  /**
   * Reproduce sonido al pasar el cursor
   */
  playHover(): void {
    this.hoverSfx.currentTime = 0; // Reinicia para permitir disparos rápidos
    this.hoverSfx.play().catch(() => {});
  }

  /**
   * Reproduce sonido al hacer clic
   */
  playClick(): void {
    this.clickSfx.currentTime = 0; // Reinicia para permitir clics rápidos
    this.clickSfx.play().catch(() => {});
  }
}
