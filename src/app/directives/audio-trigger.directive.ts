import { Directive, HostListener } from '@angular/core';
import { AudioService } from '../services/audio.service';

@Directive({
  selector: '[appAudioTrigger]',
  standalone: true,
})
export class AudioTriggerDirective {
  constructor(private audioService: AudioService) {}

  @HostListener('click')
  onClick(): void {
    this.audioService.playClick();
  }
}
