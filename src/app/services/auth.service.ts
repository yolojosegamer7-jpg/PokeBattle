import { Injectable } from '@angular/core';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private supabase: SupabaseClient;

  // Usamos BehaviorSubject para que toda la app sepa si hay un usuario conectado
  private currentUser = new BehaviorSubject<User | null>(null);
  currentUser$ = this.currentUser.asObservable();

  constructor() {
    // Inicializamos la conexión con tus claves del environment
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseKey);

    // Verificamos si ya hay una sesión activa al cargar la página
    this.supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        this.currentUser.next(data.session.user);
      }
    });

    // Escuchamos si el usuario inicia o cierra sesión
    this.supabase.auth.onAuthStateChange((event, session) => {
      this.currentUser.next(session?.user || null);
    });
  }

  // Función para REGISTRAR un nuevo Duelista
  async register(email: string, password: string, username: string) {
    const { data, error } = await this.supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username,
        }
      }
    });
    if (error) throw error;
    return data;
  }

  // Función para INICIAR SESIÓN
  async login(email: string, password: string) {
    const { data, error } = await this.supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;

    // Guardamos el nombre del jugador en el localStorage para usarlo en el tablero
    if (data.user?.user_metadata?.['username']) {
      localStorage.setItem('nombreJugador', data.user.user_metadata['username']);
    }

    return data;
  }

  // Función para CERRAR SESIÓN
  async logout() {
    const { error } = await this.supabase.auth.signOut();
    if (error) throw error;
    localStorage.removeItem('nombreJugador');
  }
}
