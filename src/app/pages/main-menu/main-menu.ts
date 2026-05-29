import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SqliteService } from '../../services/sqlite';
import { AudioService } from '../../services/audio.service';
import { AudioTriggerDirective } from '../../directives/audio-trigger.directive';
import { SettingsService, GraphicsQuality } from '../../services/settings.service';

@Component({
  selector: 'app-main-menu',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, AudioTriggerDirective],
  templateUrl: './main-menu.html',
  styleUrl: './main-menu.css',
})
export class MainMenu implements OnInit {
  username = 'Entrenador';
  history: Array<{ winner: string; date: string }> = [];

  // Estados para los modales
  showPlayModes = false;
  showLoginModal: boolean = false;
  showSettings: boolean = false;

  // Valores de volumen REALES (los que usa el juego)
  volumenGeneral = 80;
  musica = 60;
  efectosSonido = 75;

  // Valores de volumen TEMPORALES (usados dentro del modal)
  tempVolumen = 80;
  tempMusica = 60;
  tempEfectos = 75;
  
  // Valores gráficos
  tempGraphics: GraphicsQuality = 'high';
  originalGraphics: GraphicsQuality = 'high';

  constructor(
    private sqliteService: SqliteService,
    public audioService: AudioService,
    private settingsService: SettingsService
  ) {}

  ngOnInit(): void {
    this.username = this.sqliteService.loadUsername() ?? 'Entrenador';
    this.history = this.sqliteService.loadHistory().slice(0, 4).map((entry) => ({
      winner: entry.winner,
      date: new Date(entry.date).toLocaleString(),
    }));
    this.audioService.playMusic('menu');

    const state = history.state as { openPlayModes?: boolean };
    if (state?.openPlayModes) {
      this.showPlayModes = true;
    }
  }

  // --- MÉTODOS DE CONTROL ---

  toggleLoginModal(): void {
    this.showLoginModal = !this.showLoginModal;
  }

  // Abre el modal y crea la copia temporal
  openSettings(): void {
    this.tempVolumen = this.volumenGeneral;
    this.tempMusica = this.musica;
    this.tempEfectos = this.efectosSonido;
    this.originalGraphics = this.settingsService.getGraphicsQuality();
    this.tempGraphics = this.originalGraphics;
    this.showSettings = true;
  }

  onGraphicsChange(): void {
    // Aplica el efecto inmediatamente (sin necesidad de recargar)
    this.settingsService.setGraphicsQuality(this.tempGraphics);
  }

  // Guarda los cambios y cierra
  confirmSettings(): void {
    this.volumenGeneral = this.tempVolumen;
    this.musica = this.tempMusica;
    this.efectosSonido = this.tempEfectos;
    // La calidad gráfica ya se aplicó y guardó en onGraphicsChange
    this.showSettings = false;
  }

  // Descarta los cambios y cierra
  cancelSettings(): void {
    // Restaura la calidad gráfica a su estado anterior si el usuario cancela
    this.settingsService.setGraphicsQuality(this.originalGraphics);
    this.showSettings = false;
  }
}
