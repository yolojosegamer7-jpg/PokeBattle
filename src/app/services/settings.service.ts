import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export type GraphicsQuality = 'ultra' | 'high' | 'medium' | 'low';
export type CpuDifficulty = 'Fácil' | 'Medio' | 'Difícil' | 'Experto';

@Injectable({
  providedIn: 'root'
})
export class SettingsService {
  private readonly GRAPHICS_STORAGE_KEY = 'pokebattle_graphics_quality';
  private readonly VOLUME_STORAGE_KEY = 'pokebattle_volumes';
  private readonly DIFFICULTY_STORAGE_KEY = 'pokebattle_cpu_difficulty';

  private graphicsQualitySubject = new BehaviorSubject<GraphicsQuality>(this.loadGraphicsQuality());
  private volumeSubject = new BehaviorSubject<{
    general: number;
    music: number;
    effects: number;
  }>(this.loadVolumes());
  private difficultySubject = new BehaviorSubject<CpuDifficulty>(this.loadDifficulty());

  graphicsQuality$ = this.graphicsQualitySubject.asObservable();
  volumes$ = this.volumeSubject.asObservable();
  difficulty$ = this.difficultySubject.asObservable();

  constructor() {
    this.applyGraphicsQuality(this.graphicsQualitySubject.value);
  }

  private loadGraphicsQuality(): GraphicsQuality {
    const saved = localStorage.getItem(this.GRAPHICS_STORAGE_KEY);
    return (saved as GraphicsQuality) || 'high';
  }

  private loadVolumes(): { general: number; music: number; effects: number } {
    const saved = localStorage.getItem(this.VOLUME_STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
    return { general: 80, music: 60, effects: 75 };
  }

  private loadDifficulty(): CpuDifficulty {
    const saved = localStorage.getItem(this.DIFFICULTY_STORAGE_KEY);
    return (saved as CpuDifficulty) || 'Medio';
  }

  setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQualitySubject.next(quality);
    this.applyGraphicsQuality(quality);
    localStorage.setItem(this.GRAPHICS_STORAGE_KEY, quality);
  }

  getGraphicsQuality(): GraphicsQuality {
    return this.graphicsQualitySubject.value;
  }

  private applyGraphicsQuality(quality: GraphicsQuality): void {
    document.body.classList.remove('graphics-ultra', 'graphics-high', 'graphics-medium', 'graphics-low');
    document.body.classList.add(`graphics-${quality}`);
  }

  setVolumes(general: number, music: number, effects: number): void {
    const volumes = { general, music, effects };
    this.volumeSubject.next(volumes);
    localStorage.setItem(this.VOLUME_STORAGE_KEY, JSON.stringify(volumes));
  }

  getVolumes(): { general: number; music: number; effects: number } {
    return this.volumeSubject.value;
  }

  setDifficulty(difficulty: CpuDifficulty): void {
    this.difficultySubject.next(difficulty);
    localStorage.setItem(this.DIFFICULTY_STORAGE_KEY, difficulty);
  }

  getDifficulty(): CpuDifficulty {
    return this.difficultySubject.value;
  }
}
