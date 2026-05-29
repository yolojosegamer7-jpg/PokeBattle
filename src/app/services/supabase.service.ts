import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

export interface OnlineRoom {
  id?: string;
  code?: string;
  jugador1_id?: string;
  jugador2_id?: string;
  host: string;
  guest?: string;
  status: 'waiting' | 'playing' | 'finished';
  turno_inicial?: 'host' | 'guest';
  turn?: string;
  createdAt?: string;
  lastUpdate?: string;
}

@Injectable({
  providedIn: 'root',
})
export class SupabaseService {
  private supabase: SupabaseClient;
  private readonly roomKey = 'pokebattle-online-rooms';

  constructor() {
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
  }

  async guardarMazoPersistente(mazo: { nombre: string, cartas: any[] }): Promise<void> {
    const { data: { user } } = await this.supabase.auth.getUser();
    // Use an anonymous session logic or local if no user, but let's try with user
    if (!user) {
      console.warn("No hay usuario en sesión, intentando guardar de forma anónima local o simulada.");
      return;
    }

    const { error } = await this.supabase
      .from('mazos')
      .upsert(
        {
          usuario_id: user.id,
          nombre: mazo.nombre,
          cartas: mazo.cartas.map(c => c.uuid), // Solo guardamos los IDs por eficiencia, o el objeto completo si la BD lo permite
          updated_at: new Date().toISOString()
        },
        { onConflict: 'usuario_id, nombre' }
      );

    if (error) {
      console.error('Error al guardar mazo persistente:', error);
      throw error;
    }
  }

  async registrarEstadisticasPartida(stats: {
    ganador: string;
    dano_causado: number;
    dano_recibido: number;
    cartas_colocadas: number;
    cartas_perdidas: number;
    cartas_modo_defensa: number;
    partida_tipo: 'cpu' | 'online';
  }): Promise<void> {
    const { data: { user } } = await this.supabase.auth.getUser();

    // 1. Insertar en estadisticas_partida
    const { error: insertError } = await this.supabase
      .from('estadisticas_partida')
      .insert({
        partida_id: crypto.randomUUID(),
        usuario_id: user?.id ?? null,
        ganador: stats.ganador,
        dano_causado: stats.dano_causado,
        dano_recibido: stats.dano_recibido,
        cartas_colocadas: stats.cartas_colocadas,
        cartas_perdidas: stats.cartas_perdidas,
        cartas_modo_defensa: stats.cartas_modo_defensa,
      });

    if (insertError) {
      console.error('Error al insertar estadísticas de partida:', insertError);
      throw insertError;
    }

    // 2. Actualizar perfil del usuario (si hay sesión activa)
    if (!user) return;

    const columnaPartidas = stats.partida_tipo === 'cpu'
      ? 'partidas_cpu'
      : 'partidas_online';

    const { error: updateError } = await this.supabase.rpc('incrementar_perfil', {
      p_usuario_id: user.id,
      p_columna_partidas: columnaPartidas,
      p_cartas_colocadas: stats.cartas_colocadas,
    });

    if (updateError) {
      // Si la función RPC no existe, hacemos el update manual como fallback
      console.warn('RPC no disponible, intentando update directo:', updateError);
      await this.supabase
        .from('perfiles')
        .upsert({
          usuario_id: user.id,
          [columnaPartidas]: 1,
          cartas_totales_colocadas: stats.cartas_colocadas,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'usuario_id' });
    }
  }

  async getMazosPersistentes(): Promise<any[]> {    const { data: { user } } = await this.supabase.auth.getUser();
    if (!user) {
      return [];
    }

    const { data, error } = await this.supabase
      .from('mazos')
      .select('*')
      .eq('usuario_id', user.id);

    if (error) {
      console.error('Error al obtener mazos persistentes:', error);
      throw error;
    }
    return data || [];
  }

  async getPerfilYMazo(usuarioId: string): Promise<{ perfil: any, mazo: any[] }> {
    let perfil = null;
    let mazo: any[] = [];
    if (!usuarioId) return { perfil, mazo };

    const { data: perfilData, error: perfilError } = await this.supabase
      .from('perfiles')
      .select('*')
      .eq('usuario_id', usuarioId)
      .single();
    if (!perfilError && perfilData) perfil = perfilData;

    const { data: mazoData, error: mazoError } = await this.supabase
      .from('mazos')
      .select('cartas')
      .eq('usuario_id', usuarioId)
      .limit(1);
    if (!mazoError && mazoData && mazoData.length > 0) mazo = mazoData[0].cartas || [];

    return { perfil, mazo };
  }

  async createRoom(host: string): Promise<OnlineRoom> {
    const nuevoCodigo = this.generateCode();

    const { data, error } = await this.supabase
      .from('partidas')
      .insert([{
        codigo: nuevoCodigo,
        status: 'waiting'
      }])
      .select();

    if (error) {
      console.error('Error detallado:', error);
      return null as any;
    }

    if (data && data.length > 0) {
      return { ...data[0], code: data[0].codigo, host: host } as OnlineRoom;
    } else {
      console.error('No se recibió respuesta de la creación de sala');
      return null as any;
    }
  }

  async joinRoom(code: string, guest: string): Promise<OnlineRoom | null> {
    const turno_inicial = Math.random() < 0.5 ? 'host' : 'guest';
    const { data, error } = await this.supabase
      .from('partidas')
      .update({ jugador2_id: guest, status: 'playing', turno_inicial })
      .eq('id', code)
      .eq('status', 'waiting')
      .select();

    if (error || !data || data.length === 0) return null;
    const room = data[0];
    return { ...room, code: room.id, host: room.jugador1_id, guest: room.jugador2_id } as OnlineRoom;
  }

  async getRoom(code: string): Promise<OnlineRoom | null> {
    const { data, error } = await this.supabase
      .from('partidas')
      .select('*')
      .eq('id', code);

    if (error || !data || data.length === 0) return null;
    const room = data[0];
    return { ...room, code: room.id, host: room.jugador1_id, guest: room.jugador2_id } as OnlineRoom;
  }

  async actualizarTurno(partidaId: string, turnoDe: 'host' | 'guest'): Promise<void> {
    const { error } = await this.supabase
      .from('partidas')
      .update({ turn: turnoDe, lastUpdate: new Date().toISOString() })
      .eq('id', partidaId);

    if (error) {
      console.error('Error al actualizar el turno en la DB:', error);
      throw error;
    }
  }

  async checkRoomStatus(code: string): Promise<string> {
    const room = await this.getRoom(code);
    return room ? room.status : 'unknown';
  }

  subscribeToRoom(code: string, callback: (room: OnlineRoom) => void): any {
    return this.supabase.channel(`room-db:${code}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'partidas', filter: `id=eq.${code}` },
        (payload) => callback({ ...payload.new, code: payload.new['id'], host: payload.new['jugador1_id'], guest: payload.new['jugador2_id'] } as OnlineRoom)
      )
      .subscribe();
  }

  async listRooms(): Promise<OnlineRoom[]> {
    const { data, error } = await this.supabase.from('partidas').select('*');
    if (error || !data) return [];
    return data.map(d => ({ ...d, code: d.id, host: d.jugador1_id, guest: d.jugador2_id })) as OnlineRoom[];
  }

  private getRooms(): OnlineRoom[] {
    if (typeof localStorage === 'undefined') {
      return [];
    }

    const value = localStorage.getItem(this.roomKey);
    if (!value) {
      return [];
    }

    try {
      return JSON.parse(value) as OnlineRoom[];
    } catch {
      return [];
    }
  }

  private saveRooms(rooms: OnlineRoom[]): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    localStorage.setItem(this.roomKey, JSON.stringify(rooms));
  }

  private generateCode(): string {
    return Math.random().toString(36).slice(2, 8).toUpperCase();
  }
}
