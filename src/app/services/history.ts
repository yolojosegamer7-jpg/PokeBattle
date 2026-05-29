import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private supabase: SupabaseClient = createClient(environment.supabaseUrl, environment.supabaseKey);

  async guardarResultado(ganadorId: string, perdedorId: string, partidaId: string) {
    const { error } = await this.supabase
      .from('resultados')
      .insert([{
        partida_id: partidaId,
        ganador_id: ganadorId,
        perdedor_id: perdedorId
      }]);
    if (error) throw error;
  }
}
