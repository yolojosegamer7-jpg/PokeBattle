import { Injectable } from '@angular/core';
import { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { Observable, Subject } from 'rxjs';

export interface SyncPayload {
  data?: any;
  [key: string]: any;
}

export interface AccionJuegoPayload {
  data?: any;
  [key: string]: any;
}

@Injectable({
  providedIn: 'root',
})
export class OnlineGameService {
  private channels = new Map<string, RealtimeChannel>();
  private moveSubjects = new Map<string, Subject<any>>();
  private accionJuegoSubjects = new Map<string, Subject<any>>();
  private presenceSubjects = new Map<string, Subject<number>>();
  private syncSubjects = new Map<string, Subject<any>>();
  private unirseSubjects = new Map<string, Subject<any>>();

  constructor(private readonly supabase: SupabaseClient) {}

  private getChannel(partidaId: string): RealtimeChannel {
    if (!this.channels.has(partidaId)) {
      const channel = this.supabase.channel(`room:${partidaId}`, {
        config: { 
          presence: { key: sessionStorage.getItem('pokebattle_jugador_id') || crypto.randomUUID() },
          broadcast: { self: true }
        }
      });

      channel.on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const count = Object.keys(state).length;
        if (this.presenceSubjects.has(partidaId)) {
          this.presenceSubjects.get(partidaId)!.next(count);
        }
      });

      channel.on('broadcast', { event: 'move' }, (payload) => {
        if (this.moveSubjects.has(partidaId)) {
          this.moveSubjects.get(partidaId)!.next(payload['payload']);
        }
      });

      channel.on('broadcast', { event: 'accion_juego' }, (payload) => {
        if (this.accionJuegoSubjects.has(partidaId)) {
          this.accionJuegoSubjects.get(partidaId)!.next(payload['payload']);
        }
      });

      channel.on('broadcast', { event: 'sync' }, (payload) => {
        if (this.syncSubjects.has(partidaId)) {
          this.syncSubjects.get(partidaId)!.next(payload['payload']);
        }
      });

      channel.on('broadcast', { event: 'jugador_unido' }, (payload) => {
        if (this.unirseSubjects.has(partidaId)) {
          this.unirseSubjects.get(partidaId)!.next(payload['payload']);
        }
      });

      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

      this.channels.set(partidaId, channel);
    }
    return this.channels.get(partidaId)!;
  }

  async crearSala(codigo: string) {
    console.log('Intentando insertar con:', { codigo: codigo, status: 'esperando' });
    const { data, error } = await this.supabase
      .from('partidas')
      .insert([{ 
        codigo: codigo, 
        status: 'esperando' 
      }])
      .select();

    if (error) {
      console.error('--- ERROR DETALLADO DE SUPABASE ---');
      console.error('Mensaje:', error.message);
      console.error('Detalles:', error.details);
      console.error('Hint:', error.hint);
      console.error('Código:', error.code);
      return null;
    }
    
    console.log('Sala creada:', data);
    return data;
  }

  async unirseSala(codigo: string, guestId?: string): Promise<any> {
    const codigoLimpio = codigo?.trim();

    const { data, error } = await this.supabase
      .from('partidas')
      .select('*')
      .eq('codigo', codigoLimpio);

    if (error) {
      console.error('Error al unirse a la sala:', error);
      return null;
    }

    return data?.[0] || null;
  }

  async emitirJugadorUnido(partidaId: string, guestId: string): Promise<void> {
    const channel = this.getChannel(partidaId);
    channel.send({
      type: 'broadcast',
      event: 'jugador_unido',
      payload: { partidaId, guestId }
    });
  }

  subscribeToJugadorUnido(partidaId: string): Observable<any> {
    if (!this.unirseSubjects.has(partidaId)) {
      this.unirseSubjects.set(partidaId, new Subject<any>());
      this.getChannel(partidaId);
    }
    return this.unirseSubjects.get(partidaId)!.asObservable();
  }

  async sendMove(partidaId: string, payload: any): Promise<void> {
    const channel = this.getChannel(partidaId);
    channel.send({
      type: 'broadcast',
      event: 'move',
      payload
    });
  }

  unsubscribeFromPartida(partidaId: string): void {
    if (this.channels.has(partidaId)) {
      const channel = this.channels.get(partidaId)!;
      channel.unsubscribe();
      this.channels.delete(partidaId);
    }
    this.moveSubjects.delete(partidaId);
    this.accionJuegoSubjects.delete(partidaId);
    this.presenceSubjects.delete(partidaId);
    this.syncSubjects.delete(partidaId);
    this.unirseSubjects.delete(partidaId);
  }

  subscribeToPartida(partidaId: string, callback?: any): Observable<any> {
    if (!this.moveSubjects.has(partidaId)) {
      this.moveSubjects.set(partidaId, new Subject<any>());
      this.getChannel(partidaId);
    }
    return this.moveSubjects.get(partidaId)!.asObservable();
  }

  subscribeToAccionJuego(partidaId: string, callback?: any): Observable<any> {
    if (!this.accionJuegoSubjects.has(partidaId)) {
      this.accionJuegoSubjects.set(partidaId, new Subject<any>());
      this.getChannel(partidaId);
    }
    return this.accionJuegoSubjects.get(partidaId)!.asObservable();
  }

  subscribeToPresence(partidaId: string, callback?: any): Observable<any> {
    if (!this.presenceSubjects.has(partidaId)) {
      this.presenceSubjects.set(partidaId, new Subject<number>());
      this.getChannel(partidaId);
    }
    return this.presenceSubjects.get(partidaId)!.asObservable();
  }

  subscribeToSync(partidaId: string, callback?: any): Observable<any> {
    if (!this.syncSubjects.has(partidaId)) {
      this.syncSubjects.set(partidaId, new Subject<any>());
      this.getChannel(partidaId);
    }
    return this.syncSubjects.get(partidaId)!.asObservable();
  }

  async enviarSync(partidaId: string, payload: any): Promise<void> {
    const channel = this.getChannel(partidaId);
    channel.send({
      type: 'broadcast',
      event: 'sync',
      payload
    });
  }

  async enviarAccionJuego(partidaId: string, payload: any): Promise<void> {
    const channel = this.getChannel(partidaId);
    channel.send({
      type: 'broadcast',
      event: 'accion_juego',
      payload: payload
    });
  }
}
