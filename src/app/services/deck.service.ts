import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DeckService {
  private supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
  }

  // Guardar un mazo en la base de datos
  async saveMazo(nombre: string, cartasIds: string[]) {
    const { data: { user } } = await this.supabase.auth.getUser();
    if (!user) throw new Error("No hay usuario autenticado");

    const { error } = await this.supabase
      .from('mazos')
      .insert([{
        usuario_id: user.id,
        nombre: nombre,
        cartas: cartasIds
      }]);

    if (error) throw error;
  }

  // Obtener los mazos del usuario actual
  async getMazos() {
    const { data: { user } } = await this.supabase.auth.getUser();
    if (!user) throw new Error("No hay usuario autenticado");

    const { data, error } = await this.supabase
      .from('mazos')
      .select('*')
      .eq('usuario_id', user.id);

    if (error) throw error;
    return data;
  }
}
