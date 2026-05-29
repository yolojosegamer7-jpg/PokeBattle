import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

interface EstadisticaPartida {
  id?: string;
  partida_id?: string;
  usuario_id?: string;
  fecha_partida: string;
  ganador: string;
  dano_causado: number;
  dano_recibido: number;
  cartas_colocadas: number;
  cartas_perdidas: number;
  cartas_modo_defensa: number;
}

@Component({
  selector: 'app-puntajes',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './puntajes.html',
  styleUrls: ['./puntajes.css'],
})
export class PuntajesComponent implements OnInit {
  // Resumen
  totalPartidas = 0;
  partidasCpu = 0;
  partidasOnline = 0;
  cartasTotales = 0;
  victorias = 0;
  derrotas = 0;
  pctVictorias = 0;
  pctDerrotas = 0;

  // Historial
  historial: EstadisticaPartida[] = [];

  private supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
  }

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.fetchDatos().catch(err =>
      console.warn('Puntajes: error al cargar datos:', err)
    );
  }

  private async fetchDatos(): Promise<void> {
    try {
      const { data: { user } } = await this.supabase.auth.getUser();

      // ── Perfil ──
      if (user) {
        const { data: perfil } = await this.supabase
          .from('perfiles')
          .select('partidas_cpu, partidas_online, cartas_totales_colocadas, victorias')
          .eq('id', user.id)
          .maybeSingle();

        if (perfil) {
          this.partidasCpu    = perfil.partidas_cpu           ?? 0;
          this.partidasOnline = perfil.partidas_online        ?? 0;
          this.cartasTotales  = perfil.cartas_totales_colocadas ?? 0;
          this.victorias      = perfil.victorias                ?? 0;
        }
      }

      // ── Historial ──
      let query = this.supabase
        .from('estadisticas_partida')
        .select(
          'id, partida_id, usuario_id, dano_causado, dano_recibido, cartas_colocadas, cartas_perdidas, cartas_modo_defensa, ganador, fecha_partida'
        )
        .order('fecha_partida', { ascending: false })
        .limit(50);

      if (user) {
        //query = query.eq('usuario_id', user.id);
      }

      const { data: stats, error } = await query;
      
      if (error) {
        console.error('Error específico de Supabase:', error);
        throw error;
      }

      this.historial = stats ?? [];
      console.log('DATOS RECIBIDOS DE SUPABASE:', this.historial);
      // ── Calcular totales ──
      if (this.victorias === 0 && this.historial.length > 0) {
        this.victorias = this.historial.filter(p =>
          p.ganador !== 'CPU' && p.ganador !== 'cpu'
        ).length;
      }

      this.totalPartidas = (this.partidasCpu + this.partidasOnline) || this.historial.length;
      this.derrotas      = Math.max(0, this.totalPartidas - this.victorias);
      this.pctVictorias  = this.totalPartidas > 0
        ? Math.round((this.victorias / this.totalPartidas) * 100) : 0;
      this.pctDerrotas   = this.totalPartidas > 0
        ? Math.round((this.derrotas  / this.totalPartidas) * 100) : 0;

    } catch (err) {
      console.warn('Puntajes: fetch falló:', err);
    }
  }

  esVictoria(p: EstadisticaPartida): boolean {
    return p.ganador !== 'CPU' && p.ganador !== 'cpu';
  }

  tipoPartida(_p: EstadisticaPartida): string {
    return 'CPU';
  }

  formatFecha(iso: string): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('es-MX', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }
}