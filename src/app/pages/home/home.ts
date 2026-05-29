import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { SqliteService } from '../../services/sqlite';
import { AudioService } from '../../services/audio.service';
import { AudioTriggerDirective } from '../../directives/audio-trigger.directive';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, AudioTriggerDirective],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  username = '';
  message = '';
  showRules = false;
  showSettings = false;
  showCredits = false;
  showLoginModal = false;
  musicVolume = 0.8;
  sfxVolume = 0.65;

  constructor(
    private sqliteService: SqliteService,
    private router: Router,
    public audioService: AudioService
  ) {}

  ngOnInit(): void {
    this.username = this.sqliteService.loadUsername() ?? '';
    this.audioService.playMusic('menu');
  }

  toggleLoginModal(): void {
    this.showLoginModal = !this.showLoginModal;
  }

  onUsernameInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.username = input.value;
  }

  startGame(): void {
    const trimmed = this.username.trim();

    if (!trimmed) {
      this.message = 'Escribe tu nombre de entrenador antes de continuar.';
      return;
    }

    this.sqliteService.saveUsername(trimmed);
    localStorage.setItem('nombreJugador', trimmed);
    this.message = `¡Bienvenido, ${trimmed}! Prepárate para el duelo.`;
    this.router.navigate(['/menu']);
  }

  openRules(): void {
    this.showRules = true;
  }

  closeRules(): void {
    this.showRules = false;
  }

  openSettings(): void {
    this.showSettings = true;
  }

  closeSettings(): void {
    this.showSettings = false;
  }

  openCredits(): void {
    this.showCredits = true;
  }

  closeCredits(): void {
    this.showCredits = false;
  }

  updateMusicVolume(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.musicVolume = Number(input.value);
  }

  updateSfxVolume(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.sfxVolume = Number(input.value);
  }
}
