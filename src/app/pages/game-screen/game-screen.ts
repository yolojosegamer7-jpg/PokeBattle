import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { PokemonCardComponent } from '../../components/pokemon-card/pokemon-card';
import { PokemonCard, PokeapiService } from '../../services/pokeapi';
import { SqliteService } from '../../services/sqlite';
import { AudioService } from '../../services/audio.service';
import { SettingsService, CpuDifficulty } from '../../services/settings.service';
import { SupabaseService } from '../../services/supabase.service';
import { OnlineGameService, SyncPayload, AccionJuegoPayload } from '../../services/online-game.service';

export interface EstadoPartida {
  lpJugador1: number;
  lpJugador2: number;
  nombreJugador1: string;
  nombreJugador2: string;
  ganador?: string;
  cartasInicialesJugador1?: (string | number)[];
  cartasInicialesJugador2?: (string | number)[];
}

type OnlineMoveType =
  | 'invoke'
  | 'toggle_defense'
  | 'draw'
  | 'sync_state';

interface OnlineMovePayload {
  type: OnlineMoveType;
  card?: PokemonCard;
  attackerUuid?: string;
  targetUuid?: string;
  enDefensa?: boolean;
  cardUuid?: string;
  startTime?: number;
  estadoPartida?: EstadoPartida;
  emisor?: string;
}

type MovimientoOrigen = 'local' | 'remoto';

@Component({
  selector: 'app-game-screen',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, PokemonCardComponent],
  templateUrl: './game-screen.html',
  styleUrls: ['./game-screen.css'],
})
export class GameScreenComponent implements OnInit, OnDestroy {
  roomSubscription: any;
  turnoInicial: 'host' | 'guest' | null = null;

  playerDeck: PokemonCard[] = [];
  playerHand: PokemonCard[] = [];
  playerField: PokemonCard[] = [];
  cpuDeck: PokemonCard[] = [];
  cpuHand: PokemonCard[] = [];
  cpuField: PokemonCard[] = [];
  playerLifePoints = 4000;
  cpuLifePoints = 4000;
  turn: 'player' | 'cpu' = 'player';
  message = 'Comienza la partida.';
  isLoading = false;
  selectedAttacker: PokemonCard | null = null;
  selectedTarget: PokemonCard | null = null;
  atacanteActivo: PokemonCard | null = null;
  objetivoActivo: PokemonCard | null = null;

  draggedCard: PokemonCard | null = null;
  summonedCards: Set<string> = new Set();

  cardsThatAttackedThisTurn: Set<string> = new Set();

  turnTimer = 20;
  timerInterval: any;
  currentTurnStartTime: number = 0;

  isPaused: boolean = false;
  showGameOverModal: boolean = false;
  winnerName: string = '';
  showSettingsModal = false;
  showAudioSettings = false;
  musicVolume = 50;
  sfxVolume = 50;
  nombreJugador: string = '';
  isCpuDrawing: boolean = false;
  hasDrawnThisTurn: boolean = false;
  hasSummonedThisTurn: boolean = false;
  currentDifficulty: CpuDifficulty = 'Medio';
  showTurnBanner = false;

  estadoPartida?: EstadoPartida;

  modoJuego: 'cpu' | 'online' = 'cpu';
  juegoListo = false;
  mostrarLobby = false;
  idPartidaInput = '';
  partidaId: string | null = null;
  esHost = false;
  nombreOponenteOnline = '';
  private onlineMoveSub?: Subscription;
  private onlineUnirseSub?: Subscription;
  private onlineSyncSub?: Subscription;
  private onlineAccionJuegoSub?: Subscription;

  private async procesarAccionJuego(payload: any): Promise<void> {
    if (!payload || !payload.tipo) return;


    switch (payload.tipo) {
      case 'ATAQUE':
        if (payload.target === 'face') {
          if (payload.attackerUuid) await this.ejecutarAtaqueDirecto(payload.attackerUuid);
        } else {
          if (payload.attackerUuid && payload.target) await this.ejecutarAtaqueCarta(payload.attackerUuid, payload.target);
        }
        break;
    }
  }
  private onlineJugadorSub?: Subscription;
  private onlineEstadoInicialSub?: Subscription;
  private onlinePresenceSub?: Subscription;
  private readonly jugadoresConectados = new Set<string>();
  public activeUsers = 0;

  miTurno: boolean = false;

  nombreRival: string = '';
  mazoRival: any[] = [];

  // ── Estadísticas de partida en tiempo real ──
  private currentMatchStats = {
    damageDealt:    0,
    damageReceived: 0,
    cardsPlaced:    0,
    cardsLost:      0,
    cardsDefMode:   0,
  };

  // ── Métodos de seguimiento ──
  private onCardPlaced(): void          { this.currentMatchStats.cardsPlaced++; }
  private onDamageDealt(amount: number): void   { this.currentMatchStats.damageDealt    += amount; }
  private onDamageReceived(amount: number): void { this.currentMatchStats.damageReceived += amount; }
  private onCardLost(): void            { this.currentMatchStats.cardsLost++; }
  private onCardDefMode(): void         { this.currentMatchStats.cardsDefMode++; }

  private resetMatchStats(): void {
    this.currentMatchStats = {
      damageDealt: 0, damageReceived: 0,
      cardsPlaced: 0, cardsLost: 0, cardsDefMode: 0,
    };
  }

  constructor(
    private pokeapiService: PokeapiService,
    private sqliteService: SqliteService,
    private cdr: ChangeDetectorRef,
    public audioService: AudioService,
    private settingsService: SettingsService,
    private supabaseService: SupabaseService,
    private onlineGame: OnlineGameService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  get nombreOponente(): string {
    if (this.modoJuego === 'online') {
      return this.nombreOponenteOnline;
    }
    return 'CPU';
  }

  actualizarVida(cambio: number, objetivo: 'player' | 'cpu'): void {
    if (objetivo === 'player') {
      this.playerLifePoints = Math.max(0, this.playerLifePoints + cambio);
    } else {
      this.cpuLifePoints = Math.max(0, this.cpuLifePoints + cambio);
    }
    this.cdr.detectChanges();
  }

  private async cargarDatosRival(idOponente: string | undefined): Promise<void> {
    if (!idOponente) {
      console.log('El ID del rival llegó vacío o sin perfil:', idOponente);
      return;
    }

    const { perfil, mazo } = await this.supabaseService.getPerfilYMazo(idOponente);

    if (!perfil) {
      console.log('El ID del rival llegó vacío o sin perfil:', idOponente);
    } else {
      this.nombreRival = perfil.nombre || perfil.username || 'Rival';
      this.nombreOponenteOnline = this.nombreRival;
    }

    if (mazo && mazo.length > 0) {
      this.mazoRival = mazo;
      this.cpuDeck = [...this.createDeck(this.mazoRival)];
      if (!this.cpuHand || this.cpuHand.length === 0) {
        this.cpuHand = [];
        this.drawToHand(this.cpuDeck, this.cpuHand, 5);
      }
    }

    this.cdr.detectChanges();
  }

  private mostrarBannerTurno(): void {
    this.showTurnBanner = true;
    this.cdr.detectChanges();
    setTimeout(() => {
      this.showTurnBanner = false;
      this.cdr.detectChanges();
    }, 1200);
  }

  /**
   * Fuente única de verdad para el cálculo de daño.
   *
   * - Atacante vs Atacante (enDefensa=false): Math.max(0, atk - defensorAtk)
   * - Atacante vs Defensor (enDefensa=true):  Math.max(0, atk - defensorDef)
   * - isCpuAttacker aplica el multiplicador de dificultad al daño final.
   */
  private calcularDaño(
    atacante: PokemonCard,
    defensor: PokemonCard,
    isCpuAttacker: boolean = false
  ): number {
    const stat = defensor.enDefensa ? defensor.defense : defensor.attack;
    const rawDamage = Math.max(0, atacante.attack - stat);

    if (!isCpuAttacker || this.modoJuego === 'online') return rawDamage;

    // Multiplicador de dificultad para ataques de la CPU
    const multiplier: Record<CpuDifficulty, number> = {
      'Fácil':   0.75,
      'Medio':   1.0,
      'Difícil': 1.25,
      'Experto': 1.5,
    };
    return Math.round(rawDamage * (multiplier[this.currentDifficulty] ?? 1.0));
  }

  /**
   * Daño directo a LP (campo vacío). También escala con dificultad para la CPU.
   */
  private calcularDañoDirecto(atacante: PokemonCard, isCpuAttacker: boolean = false): number {
    if (!isCpuAttacker || this.modoJuego === 'online') return atacante.attack;

    const multiplier: Record<CpuDifficulty, number> = {
      'Fácil':   0.75,
      'Medio':   1.0,
      'Difícil': 1.25,
      'Experto': 1.5,
    };
    return Math.round(atacante.attack * (multiplier[this.currentDifficulty] ?? 1.0));
  }

  async esperar(ms: number) {
    const start = Date.now();
    let elapsed = 0;
    while (elapsed < ms) {
      if (!this.isPaused) {
        await new Promise(resolve => setTimeout(resolve, 50));
        elapsed += 50;
      } else {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  }

  robarCarta(origen: MovimientoOrigen = 'local', cartaRemota?: PokemonCard): void {
    if (origen === 'remoto') {
      if (cartaRemota) {
        this.cpuHand.push(cartaRemota);
        this.message = `${this.nombreOponente} robó una carta.`;
        this.cdr.detectChanges();
      }
      return;
    }

    if (this.estaBloqueadoPorConexion()) return;
    if (this.turn !== 'player' || !this.miTurno || this.playerDeck.length === 0 || this.isPaused) {
      return;
    }
    if (this.hasDrawnThisTurn) {
      this.message = 'Solo puedes robar una carta por turno.';
      return;
    }
    if (this.playerHand.length >= 60) {
      this.message = 'Tu mano está llena (máximo 60 cartas).';
      return;
    }
    const carta = this.playerDeck.shift();
    if (!carta) {
      return;
    }

    this.playerHand.push(carta);
    this.hasDrawnThisTurn = true;
    this.message = `Has robado a ${carta.name}.`;
    this.cdr.detectChanges();

    if (this.modoJuego === 'online' && this.partidaId) {
      void this.onlineGame.sendMove(this.partidaId, { type: 'draw', card: { ...carta }, emisor: this.esHost ? 'host' : 'guest' });
    }
  }

  robarCartaJugador(): void {
    this.robarCarta('local');
  }

  cancelarLobbyYVolverMenu(): void {
    if (this.modoJuego !== 'online') {
      return;
    }

    if (this.roomSubscription) {
      this.roomSubscription.unsubscribe();
      this.roomSubscription = undefined;
    }

    this.desconectarPartidaOnline();
    this.partidaId = null;
    this.juegoListo = false;
    this.mostrarLobby = false;
    this.idPartidaInput = '';
    this.esHost = false;
    this.nombreOponenteOnline = '';
    this.jugadoresConectados.clear();
    sessionStorage.removeItem('pokebattle_partida_id');

    void this.router.navigate(['/menu'], {
      state: { openPlayModes: true },
    });
  }

  robarCartaCPU(): void {
    if (this.cpuDeck.length === 0) return;
    const randomIdx = Math.floor(Math.random() * this.cpuDeck.length);
    const baseCard = this.cpuDeck[randomIdx];
    const carta = { ...baseCard, uuid: `drawn-${Date.now()}-${Math.random()}` };
    this.cpuHand.push(carta);
  }

  togglePausa(): void {
    this.isPaused = true;
    this.showSettingsModal = true;
  }

  toggleSettings() {
    this.showSettingsModal = false;
    this.isPaused = false;
    this.showAudioSettings = false;
  }

  openAudioSettings() {
    this.showAudioSettings = true;
  }

  closeAudioSettings() {
    this.showAudioSettings = false;
  }

  updateMusicVolume(event: Event) {
    const input = event.target as HTMLInputElement;
    this.musicVolume = parseInt(input.value, 10);
  }

  updateSfxVolume(event: Event) {
    const input = event.target as HTMLInputElement;
    this.sfxVolume = parseInt(input.value, 10);
  }

  setDifficulty(diff: CpuDifficulty): void {
    this.currentDifficulty = diff;
    this.settingsService.setDifficulty(diff);
  }

  async ngOnInit(): Promise<void> {
    this.nombreJugador = localStorage.getItem('nombreJugador') || 'Jugador';
    this.currentDifficulty = this.settingsService.getDifficulty();
    this.audioService.playMusic('battle');
    this.configurarModoJuego();
    if (this.modoJuego === 'online') {
      this.prepararLobbyOnline();
    } else {
      this.prepararModoCpu();
    }

    // Suscripción unificada de movimientos del juego en la inicialización (ngOnInit)
    this.route.queryParams.subscribe(params => {
      const idUrl = params['partidaId'];
      if (idUrl) {
        this.partidaId = idUrl.trim().toUpperCase();
      }

      if (this.modoJuego === 'online' && this.partidaId) {
        this.onlineAccionJuegoSub?.unsubscribe(); // Limpiar previas por si hay recarga de ruta

        this.onlineAccionJuegoSub = this.onlineGame
          .subscribeToAccionJuego(this.partidaId)
          .subscribe((data: any) => {
            this.miTurno = true;
            this.cdr.detectChanges();
          });
      }
    });

    await this.startNewMatch();

    // Forzado de turno: Si el tiempo llega a cero en la otra pantalla, tomo el turno a la fuerza
    setInterval(() => {
      if (this.turnTimer <= 0 && this.miTurno === false) {
        this.miTurno = true;
        this.cdr.detectChanges();
      }
    }, 1000);
  }

  ngOnDestroy(): void {
    if (this.timerInterval) clearInterval(this.timerInterval);
    if (this.roomSubscription) {
      this.roomSubscription.unsubscribe();
    }
    this.onlineMoveSub?.unsubscribe();
    this.onlineJugadorSub?.unsubscribe();
    this.onlineUnirseSub?.unsubscribe();
    this.onlineSyncSub?.unsubscribe();
    this.onlineEstadoInicialSub?.unsubscribe();
    if (this.modoJuego === 'online' && this.partidaId) {
      this.onlineGame.unsubscribeFromPartida(this.partidaId);
    }
  }

  private configurarModoJuego(): void {
    const onlineParam = this.route.snapshot.queryParamMap.get('online');
    const esOnline = onlineParam === '1' || onlineParam === 'true';

    this.modoJuego = esOnline ? 'online' : 'cpu';

    if (this.modoJuego === 'online') {
      this.partidaId = null;
      this.juegoListo = false;
      this.mostrarLobby = true;
    } else {
      this.partidaId = null;
      this.juegoListo = true;
      this.isPaused = false;
    }
  }

  /** Modo CPU: sin lobby ni Realtime; partida lista al instante. */
  private prepararModoCpu(): void {
    this.juegoListo = true;
    this.isPaused = false;
    this.jugadoresConectados.clear();
  }

  /** Solo modo online: pantalla de lobby antes de conectar Realtime. */
  private prepararLobbyOnline(): void {
    this.juegoListo = false;
    this.mostrarLobby = true;
    this.isPaused = true;
    this.partidaId = null;

    const idDesdeUrl = this.route.snapshot.queryParamMap.get('partidaId');
    if (idDesdeUrl) {
      this.idPartidaInput = idDesdeUrl.trim().toUpperCase();
    }
  }

  async crearPartida(): Promise<void> {
    if (this.modoJuego !== 'online') return;

    this.esHost = true;
    try {
      const codigoGenerado = Math.random().toString(36).slice(2, 8).toUpperCase();
      const room = await this.onlineGame.crearSala(codigoGenerado);

      if (!room) {
        console.error('No se recibió respuesta de la creación de sala');
        return;
      }

      this.partidaId = codigoGenerado;

      // Forzar la URL para que el jugador 1 (Host) también active el listener de ngOnInit
      void this.router.navigate([], { queryParams: { online: '1', partidaId: this.partidaId }, queryParamsHandling: 'merge' });

      sessionStorage.setItem('pokebattle_partida_id', this.partidaId || '');

      this.mostrarLobby = false;
      this.message = `Sala creada. Comparte el ID: ${this.partidaId}`;

      // Handshake: El host escucha el evento broadcast del jugador 2 y la presencia
      this.onlineUnirseSub = this.onlineGame.subscribeToJugadorUnido(this.partidaId!).subscribe(async (payload) => {
        // Descartar si el evento es para otra sala
        if (payload.partidaId && payload.partidaId !== this.partidaId) return;

        if (!this.juegoListo) {
          const roomActual = await this.supabaseService.getRoom(this.partidaId!);
          const idOponente = roomActual?.guest || (payload as any).guestId;
          await this.cargarDatosRival(idOponente);

          this.juegoListo = true;
          this.isPaused = false;
          this.message = 'Iniciando partida...'; // Actualizar status a iniciando
          this.nombreOponenteOnline = this.nombreRival || payload.guestId || 'Rival'; // Cargar datos del jugador 2

          this.turnoInicial = 'host';
          const roomData = { turno_inicial: this.turnoInicial, host: this.nombreJugador, guest: this.nombreOponenteOnline };

          // Sincronizar el inicio con el jugador 2
          this.onlineGame.enviarSync(this.partidaId!, { evento: 'partida_iniciada', room: roomData });

          this.iniciarPartidaOnline(roomData);
          this.cdr.detectChanges(); // Forzamos la actualización inmediata de la UI
        }
      });

      this.onlinePresenceSub = this.onlineGame.subscribeToPresence(this.partidaId!).subscribe((count) => {
        this.activeUsers = count;
        // Opcional: usar presence para validaciones adicionales
      });

      this.cdr.detectChanges();
    } catch (e) {
      console.error(e);
      this.message = 'Error al crear la sala';
      this.cdr.detectChanges();
    }
  }

  async unirsePartida(id?: string): Promise<void> {
    if (this.modoJuego !== 'online') return;

    const salaId = (id ?? this.idPartidaInput).trim().toUpperCase();
    if (!salaId) {
      this.message = 'Ingresa un ID de partida válido.';
      return;
    }

    this.isLoading = true; // Activa el estado loading (deshabilita el botón)
    this.cdr.detectChanges();

    try {
      // Consultar usando onlineGameService
      const room = await this.onlineGame.unirseSala(salaId, this.nombreJugador);

      if (room) {
        this.esHost = false;
        this.partidaId = room.codigo ?? salaId;

        await this.cargarDatosRival(room.host);
        this.nombreOponenteOnline = this.nombreRival || room.host || 'Rival';
        sessionStorage.setItem('pokebattle_partida_id', this.partidaId || '');

        this.mostrarLobby = false;
        this.message = 'Conectando con el anfitrión...';

        // Emitir handshake al unirse
        setTimeout(async () => {
          await this.onlineGame.emitirJugadorUnido(this.partidaId!, this.nombreJugador);
        }, 500); // Dar tiempo para que los canales se inicialicen

        // Escuchar sincronización de inicio
        this.onlineSyncSub = this.onlineGame.subscribeToSync(this.partidaId!).subscribe((payload) => {
          if (payload.evento === 'partida_iniciada' && !this.juegoListo) {
            this.turnoInicial = payload.room.turno_inicial;
            void this.router.navigate(['/pve'], { queryParams: { online: '1', partidaId: this.partidaId } });
            this.iniciarPartidaOnline(payload.room);
          } else {
            this.procesarSync(payload);
          }
        });

      } else {
        console.log('Depuración: Intento de unirse a sala fallido. Código:', salaId);
        alert('Código de sala inválido');
        this.message = 'No se pudo unirse a la sala. Verifica el código.';
      }
    } catch (e) {
      console.error(e);
      alert('Código de sala inválido');
      this.message = 'Error al unirse a la sala.';
    } finally {
      this.isLoading = false; // Desactiva el estado loading
      this.cdr.detectChanges();
    }
  }

  private iniciarPartidaOnline(room: any) {
    this.subscribeToPartida(this.partidaId!);

    if ((this.esHost && room.turno_inicial === 'host') || (!this.esHost && room.turno_inicial === 'guest')) {
      this.turn = 'player';
      this.miTurno = true;
      this.message = '¡Tú empiezas primero!';
      this.activarPartidaOnline();
    } else {
      this.turn = 'cpu';
      this.miTurno = false;
      this.message = 'Tu oponente empieza primero.';
      this.activarPartidaOnline();
    }
    this.cdr.detectChanges();
  }

  /** Solo modo online: suscripción Realtime a la sala indicada. */
  subscribeToPartida(partidaId: string): void {
    // Independencia del CPU: evitamos cualquier lógica de red
    if (this.modoJuego === 'cpu') {
      return;
    }
    if (this.modoJuego !== 'online' || !partidaId) {
      return;
    }

    // Si ya estamos en esta partida, no eliminamos la suscripción activa ni el canal
    const esMismaPartida = this.partidaId === partidaId;
    this.desconectarPartidaOnline(esMismaPartida);

    this.partidaId = partidaId;
    this.jugadoresConectados.clear();
    if (!esMismaPartida) {
      this.juegoListo = false;
      this.isPaused = true;
    }

    const jugadorId =
      sessionStorage.getItem('pokebattle_jugador_id') ?? crypto.randomUUID();
    sessionStorage.setItem('pokebattle_jugador_id', jugadorId);
    this.jugadoresConectados.add(jugadorId);

    // Suscripción a movimientos de juego
    this.onlineMoveSub = this.onlineGame
      .subscribeToPartida(partidaId)
      .subscribe((payload) => {
        const movePayload = payload as OnlineMovePayload;


        // Sincronización del cronómetro mediante el startTime
        if (movePayload.startTime !== undefined) {
          this.currentTurnStartTime = movePayload.startTime;
          const tiempoMaximoPorTurno = 20;
          this.turnTimer = Math.max(0, tiempoMaximoPorTurno - Math.floor((Date.now() - this.currentTurnStartTime) / 1000));
        }

        void this.ejecutarMovimiento(movePayload, true);
      });

    // Suscripción a la presencia de usuarios
    this.onlinePresenceSub = this.onlineGame
      .subscribeToPresence(partidaId)
      .subscribe((count) => {
        this.activeUsers = count;
        if (count < 2 && this.juegoListo && !this.showGameOverModal) {
          this.juegoListo = false;
          this.isPaused = true;
          if (this.timerInterval) clearInterval(this.timerInterval);
          this.message = 'Tu rival ha abandonado la sala. Esperando rival...';
          this.cdr.detectChanges();
        }
      });

    // Ambos escuchan 'sync' para unificar el estado
    this.onlineSyncSub = this.onlineGame
      .subscribeToSync(partidaId)
      .subscribe((payload) => {
        this.procesarSync(payload);
      });

    // Sincronización inicial si fuera necesaria (opcional)
    if (this.esHost) {
      setTimeout(() => {
        if (this.partidaId) {
          const syncData: SyncPayload = {
            nombreJugador1: this.nombreJugador,
            nombreJugador2: this.nombreOponenteOnline,
            lpJugador1: this.playerLifePoints,
            lpJugador2: this.cpuLifePoints,
            startTime: this.currentTurnStartTime || Date.now(),
            cartasJugador1: this.playerDeck.map(c => c.id),
            cartasJugador2: this.cpuDeck.map(c => c.id)
          } as any;
          void this.onlineGame.enviarSync(this.partidaId, syncData)
            .catch((err) => console.warn('No se pudo enviar sync:', err));
        }
      }, 500);
    }
  }

  private procesarSync(payload: SyncPayload): void {
    if (this.esHost) {
      if (payload['lpJugador1'] != null) {
        this.playerLifePoints = payload['lpJugador1'];
      }
      if (payload['lpJugador2'] != null) {
        this.cpuLifePoints = payload['lpJugador2'];
      }
    } else {
      if (payload['lpJugador2'] != null) {
        this.playerLifePoints = payload['lpJugador2'];
      }
      if (payload['lpJugador1'] != null) {
        this.cpuLifePoints = payload['lpJugador1'];
      }
    }

    // El inicio de partida se maneja en iniciarPartidaOnline
    this.cdr.detectChanges();
  }

  private desconectarPartidaOnline(mantenerConexion = false): void {
    this.onlineMoveSub?.unsubscribe();
    if (!mantenerConexion) {
      this.onlineUnirseSub?.unsubscribe();
      this.onlineUnirseSub = undefined;
    }
    this.onlineSyncSub?.unsubscribe();
    this.onlinePresenceSub?.unsubscribe();
    this.onlineAccionJuegoSub?.unsubscribe();
    this.onlineAccionJuegoSub = undefined;
    this.onlinePresenceSub = undefined;
    this.onlineSyncSub = undefined;
    this.onlineMoveSub = undefined;

    if (this.partidaId && !mantenerConexion) {
      this.onlineGame.unsubscribeFromPartida(this.partidaId);
    }
  }

  private activarPartidaOnline(startTime?: number): void {
    this.juegoListo = true;
    this.isPaused = false;
    this.mostrarBannerTurno();
    this.reiniciarTemporizador(startTime);
    this.cdr.detectChanges();
  }

  private estaBloqueadoPorConexion(): boolean {
    if (this.modoJuego === 'online') {
      if (!this.juegoListo || !this.nombreJugador || !this.nombreOponenteOnline) {
      this.message = 'Esperando a que se conecte el rival...';
      this.cdr.detectChanges();
      return true;
      }
    }
    return false;
  }

  /**
   * Ejecuta un movimiento en pantalla. Si esRemoto es false y modo online,
   * reenvía el payload al rival (sin bucles).
   */
  async ejecutarMovimiento(
    payload: OnlineMovePayload,
    esRemoto = false
  ): Promise<void> {
    if (!payload?.type) {
      return;
    }

    if (this.modoJuego === 'online' && !this.juegoListo) {
      return;
    }

    const origen: MovimientoOrigen = esRemoto ? 'remoto' : 'local';

    switch (payload.type) {
      case 'invoke':
        if (payload.card) {
          this.aplicarInvoke(payload.card, origen);
        }
        break;
      case 'draw':
        if (origen === 'remoto' && payload.card) {
          this.cpuHand.push(payload.card);
          this.message = `${this.nombreOponente} robó una carta.`;
        }
        break;
      case 'toggle_defense':
        this.aplicarToggleDefensa(
          payload.cardUuid,
          payload.enDefensa,
          origen
        );
        break;
      case 'sync_state':
        if (origen === 'remoto' && payload.estadoPartida) {
          this.estadoPartida = payload.estadoPartida;
          if (this.esHost) {
            this.playerLifePoints = payload.estadoPartida.lpJugador1;
            this.cpuLifePoints = payload.estadoPartida.lpJugador2;
          } else {
            this.playerLifePoints = payload.estadoPartida.lpJugador2;
            this.cpuLifePoints = payload.estadoPartida.lpJugador1;
          }
        }
        break;
    }

    if (this.playerLifePoints <= 0 || this.cpuLifePoints <= 0) {
      this.registerResult();
    }

    this.cdr.detectChanges();
  }

  private enviarSincronizacionDeEstado(): void {
    if (this.modoJuego !== 'online' || !this.partidaId) return;

    let ganadorCalculado: string | undefined;
    if (this.playerLifePoints <= 0 || this.cpuLifePoints <= 0) {
      ganadorCalculado = this.playerLifePoints <= 0 ? this.nombreOponenteOnline : this.nombreJugador;
    }

    const estado: EstadoPartida = {
      lpJugador1: this.esHost ? this.playerLifePoints : this.cpuLifePoints,
      lpJugador2: this.esHost ? this.cpuLifePoints : this.playerLifePoints,
      nombreJugador1: this.esHost ? this.nombreJugador : this.nombreOponenteOnline,
      nombreJugador2: this.esHost ? this.nombreOponenteOnline : this.nombreJugador,
      ganador: ganadorCalculado,
      cartasInicialesJugador1: this.esHost ? this.playerDeck.map(c => c.id) : this.cpuDeck.map(c => c.id),
      cartasInicialesJugador2: this.esHost ? this.cpuDeck.map(c => c.id) : this.playerDeck.map(c => c.id)
    };
    void this.onlineGame.sendMove(this.partidaId, {
      type: 'sync_state',
      estadoPartida: estado,
      startTime: this.currentTurnStartTime,
      emisor: this.esHost ? 'host' : 'guest'
    });
  }

  private aplicarFinTurnoLocalOnline(): void {
    this.turn = 'cpu';
    this.miTurno = false;
    this.cardsThatAttackedThisTurn.clear();
    this.hasDrawnThisTurn = false;
    this.hasSummonedThisTurn = false;
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.message = 'Esperando turno del rival...';
    this.mostrarBannerTurno();
  }

  reiniciarTemporizador(startTime?: number): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }

    if (this.modoJuego === 'cpu') {
      this.turnTimer = 20;
      this.cdr.detectChanges();

      this.timerInterval = setInterval(() => {
        if (!this.isPaused) {
          this.turnTimer--;
          this.cdr.detectChanges();

          if (this.turnTimer <= 0) {
            clearInterval(this.timerInterval);
            if (this.turn === 'player') {
              this.message = '¡Tiempo agotado! Cambio de turno automático.';
              this.finishTurn(true);
            } else {
              this.iniciarTurnoJugador();
            }
          }
        }
      }, 1000);
    } else {
      this.currentTurnStartTime = startTime || Date.now();
      const tiempoMaximoPorTurno = 20;

      const elapsedSeconds = Math.floor((Date.now() - this.currentTurnStartTime) / 1000);
      this.turnTimer = Math.max(0, tiempoMaximoPorTurno - elapsedSeconds);
      this.cdr.detectChanges();

      this.timerInterval = setInterval(() => {
        if (this.juegoListo) {
          const tiempoRestante = tiempoMaximoPorTurno - Math.floor((Date.now() - this.currentTurnStartTime) / 1000);
          this.turnTimer = Math.max(0, tiempoRestante);
          this.cdr.detectChanges();

          if (this.turnTimer <= 0) {
            clearInterval(this.timerInterval);
            if (this.turn === 'player') {
              this.message = '¡Tiempo agotado! Cambio de turno automático.';
              this.finishTurn(true);
            }
          }
        }
      }, 1000);
    }
  }

  async startNewMatch(): Promise<void> {
    if (this.modoJuego === 'online' && this.partidaId) {
      const estado = await this.supabaseService.checkRoomStatus(this.partidaId);
      if (estado !== 'playing') {
        this.message = 'Esperando a que la sala esté lista...';
        return;
      }
    }

    if (this.timerInterval) clearInterval(this.timerInterval);
    this.isLoading = true;
    this.message = 'Cargando cartas...';
    this.summonedCards.clear();
    this.cardsThatAttackedThisTurn.clear();

    this.showGameOverModal = false;
    this.hasDrawnThisTurn = false;
    this.hasSummonedThisTurn = false;

    // Resetear contadores de estadísticas
    this.resetMatchStats();

    const activeDeckName = localStorage.getItem('pokebattle_active_deck');
    let savedDeck = this.sqliteService.loadDeck().slice(0, 40);

    if (activeDeckName) {
        const mazosList = this.sqliteService.loadDecksList() || [];
        const found = mazosList.find(m => m.nombre === activeDeckName);
        if (found && found.cartas && found.cartas.length > 0) {
            savedDeck = found.cartas.slice(0, 40);
        }
    }

    const seedCards = savedDeck.length > 0 ? savedDeck : this.buildDemoCards();

    if (!this.playerDeck || this.playerDeck.length === 0) {
      this.playerDeck = [...this.createDeck(seedCards)];
    }
    if (!this.cpuDeck || this.cpuDeck.length === 0) {
      this.cpuDeck = [...this.createDeck(seedCards)];
    }
    if (!this.playerHand || this.playerHand.length === 0) {
      this.playerHand = [];
      this.drawToHand(this.playerDeck, this.playerHand, 5);
    }
    if (!this.cpuHand || this.cpuHand.length === 0) {
      this.cpuHand = [];
      this.drawToHand(this.cpuDeck, this.cpuHand, 5);
    }
    if (!this.playerField) {
      this.playerField = [];
    }
    if (!this.cpuField) {
      this.cpuField = [];
    }
    if (this.playerLifePoints === 0 || this.playerLifePoints == null) {
      this.playerLifePoints = 4000;
    }
    if (this.cpuLifePoints === 0 || this.cpuLifePoints == null) {
      this.cpuLifePoints = 4000;
    }
    this.turn = 'player';
    this.selectedAttacker = null;
    this.selectedTarget = null;
    this.atacanteActivo = null;
    this.objetivoActivo = null;

    if (this.modoJuego === 'online') {
      if (this.mostrarLobby) {
        this.isPaused = true;
        this.message = 'Crea una sala o únete con un ID de partida.';
      } else if (!this.juegoListo) {
        this.isPaused = true;
        this.message = this.partidaId
          ? `Esperando rival... ID: ${this.partidaId}`
          : 'Esperando rival...';
      } else {
        this.isPaused = false;
        this.message = 'Tu turno. Roba, invoca o ataca.';
        this.reiniciarTemporizador();
      }
    } else {
      this.juegoListo = true;
      this.isPaused = false;
      this.miTurno = true;
      this.message = 'Tu turno. Invoca, roba o ataca libremente.';
      this.reiniciarTemporizador();
    }
    this.isLoading = false;

    try {
      const fetchedCards = await this.pokeapiService.fetchGen9Cards();
      if (fetchedCards.length > 0) {
        this.cpuDeck = [...this.createDeck(fetchedCards)];
        this.cpuHand = [];
        this.drawToHand(this.cpuDeck, this.cpuHand, 5);
      }
    } catch {
      this.message = 'Tu turno listo.';
    }
  }

  invokeCard(card: PokemonCard): void {
    if (this.estaBloqueadoPorConexion()) return;
    if (this.turn !== 'player' || !this.miTurno || this.playerField.length >= 7 || this.isPaused) {
      return;
    }
    if (this.hasSummonedThisTurn) {
      this.message = 'Solo puedes invocar un Pokémon por turno.';
      return;
    }

    const payload: OnlineMovePayload = { type: 'invoke', card: { ...card }, emisor: this.esHost ? 'host' : 'guest' };
    if (this.modoJuego === 'online' && this.partidaId) {
      void this.onlineGame.sendMove(this.partidaId, payload);
    }

    // Actualización local inmediata
    void this.ejecutarMovimiento(payload, false);
  }

  private aplicarInvoke(card: PokemonCard, origen: MovimientoOrigen): void {
    if (origen === 'local') {
      this.playerHand = this.playerHand.filter((item) => item.uuid !== card.uuid);
      this.playerField = [...this.playerField, card];
      this.hasSummonedThisTurn = true;
      this.onCardPlaced();
      this.message = `${card.name} ha sido invocado al campo.`;
      this.selectedAttacker = card;
    } else {
      if (this.cpuField.length >= 7) {
        return;
      }
      this.cpuField = [...this.cpuField, card];
      this.message = `${this.nombreOponente} invocó a ${card.name}.`;
    }

    this.summonedCards.add(card.uuid);
    this.cdr.detectChanges();
  }

  onDragStart(event: DragEvent, card: PokemonCard): void {
    if (this.estaBloqueadoPorConexion() || this.turn !== 'player' || !this.miTurno) return;
    this.draggedCard = card;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', card.uuid);
    }
  }

  onDragOver(event: DragEvent): void {
    if (this.estaBloqueadoPorConexion() || this.turn !== 'player' || !this.miTurno) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    if (
      !this.estaBloqueadoPorConexion() &&
      this.draggedCard &&
      this.turn === 'player' &&
      this.miTurno &&
      this.playerField.length < 5
    ) {
      this.invokeCard(this.draggedCard);
    }
    this.draggedCard = null;
  }

  selectAttacker(card: PokemonCard): void {
    if (this.estaBloqueadoPorConexion() || this.turn !== 'player' || !this.miTurno) return;
    if (this.cardsThatAttackedThisTurn.has(card.uuid)) {
      this.message = `${card.name} ya atacó este turno.`;
      return;
    }
    if (card.enDefensa) {
      this.message = `${card.name} está en modo defensa y no puede atacar.`;
      return;
    }
    this.selectedAttacker = card;
    this.message = `${card.name} seleccionado para atacar.`;
  }

  selectTarget(card: PokemonCard): void {
    if (this.estaBloqueadoPorConexion() || this.turn !== 'player' || !this.miTurno) return;
    this.selectedTarget = card;
    this.message = `Objetivo seleccionado: ${card.name}.`;
  }

  async attackFace(): Promise<void> {
    if (this.estaBloqueadoPorConexion()) return;
    if (!this.selectedAttacker || this.turn !== 'player' || !this.miTurno || this.isPaused) return;

      // Validación para evitar ataques directos ilegales
      const cartasEnCampo = this.cpuField;
      if (cartasEnCampo.length > 0) {
        this.message = '¡Ataca primero a los monstruos del oponente!';
        return;
      }

    const attackerUuid = this.selectedAttacker.uuid;

      if (this.modoJuego === 'online' && this.partidaId) {
        // Centralización: el ataque es un evento de red (escucha global)
        const daño = this.calcularDañoDirecto(this.selectedAttacker, false);
        await this.onlineGame.enviarAccionJuego(this.partidaId, {
          tipo: 'ATAQUE',
          target: 'face',
          attackerUuid,
          daño,
          emisor: this.esHost ? 'host' : 'guest'
        });
    }

    // Actualización optimista independiente de la red
    await this.ejecutarAtaqueDirecto(attackerUuid);

    this.selectedAttacker = null;
    this.selectedTarget = null;
    this.cdr.detectChanges(); // Forzamos repintado de la UI
  }

  async attackCard(): Promise<void> {
    if (this.estaBloqueadoPorConexion()) return;
    if (!this.selectedAttacker || !this.selectedTarget || this.turn !== 'player' || !this.miTurno || this.isPaused) {
      return;
    }

    const attackerUuid = this.selectedAttacker.uuid;
    const targetUuid = this.selectedTarget.uuid;

      if (this.modoJuego === 'online' && this.partidaId) {
        // Centralización: el ataque es un evento de red (escucha global)
        const daño = this.calcularDañoDirecto(this.selectedAttacker, false); // Calculo base de daño
        await this.onlineGame.enviarAccionJuego(this.partidaId, {
          tipo: 'ATAQUE',
          target: targetUuid,
          attackerUuid,
          daño,
          emisor: this.esHost ? 'host' : 'guest'
        });
    }

    // Actualización optimista independiente de la red
    await this.ejecutarAtaqueCarta(attackerUuid, targetUuid);

    this.selectedAttacker = null;
    this.selectedTarget = null;
    this.cdr.detectChanges(); // Forzamos repintado de la UI
  }

  private async ejecutarAtaqueDirecto(atacanteUuid: string): Promise<void> {
    // Auto-detección del origen sin depender de quién envió el evento
    const isPlayerAttacker = this.playerField.some((c) => c.uuid === atacanteUuid);
    const isCpuAttacker = this.cpuField.some((c) => c.uuid === atacanteUuid);

    if (!isPlayerAttacker && !isCpuAttacker) return;

    const campoAtacante = isPlayerAttacker ? this.playerField : this.cpuField;
    const campoRival = isPlayerAttacker ? this.cpuField : this.playerField;
    const atacante = campoAtacante.find((c) => c.uuid === atacanteUuid);
    if (!atacante) return;

    if (isPlayerAttacker) {
      if (campoRival.length > 0) {
        this.message = '¡Ataca primero a los monstruos del oponente!';
        return;
      }
      if (atacante.enDefensa) {
        this.message = `${atacante.name} está en modo defensa y no puede atacar.`;
        return;
      }
      if (this.cardsThatAttackedThisTurn.has(atacante.uuid)) {
        this.message = `${atacante.name} ya atacó este turno.`;
        return;
      }
    }

    const attackerElement = document.querySelector(
      `[data-card-uuid="${atacante.uuid}"]`
    ) as HTMLElement;
    const targetElement = document.querySelector(
      isPlayerAttacker
        ? '.opponent-info .ai-profile-section'
        : '.player-profile-absolute .ai-profile-section'
    ) as HTMLElement;

    if (attackerElement && targetElement) {
      const attackerRect = attackerElement.getBoundingClientRect();
      const targetRect = targetElement.getBoundingClientRect();
      const deltaX =
        targetRect.left +
        targetRect.width / 2 -
        (attackerRect.left + attackerRect.width / 2);
      const deltaY =
        targetRect.top +
        targetRect.height / 2 -
        (attackerRect.top + attackerRect.height / 2);

      if (attackerElement.parentElement) {
        attackerElement.parentElement.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
        attackerElement.parentElement.style.zIndex = '1000';
        attackerElement.parentElement.style.transition = 'transform 0.3s ease-in-out';
      }
    }

    this.atacanteActivo = atacante;
    this.cdr.detectChanges();
    await this.esperar(300);

    const damageDealt = this.calcularDañoDirecto(atacante, isCpuAttacker);
    const vidaObjetivo = isPlayerAttacker ? 'cpu' : 'player';
    this.actualizarVida(-damageDealt, vidaObjetivo);
    if (isPlayerAttacker) {
      this.onDamageDealt(damageDealt);
      this.message = `${atacante.name} atacó directamente y causó ${damageDealt} de daño.`;
      this.cardsThatAttackedThisTurn.add(atacante.uuid);
    } else {
      this.onDamageReceived(damageDealt);
      this.message = `${this.nombreOponente} atacó directamente con ${atacante.name} (${damageDealt} dmg).`;
    }

    if (attackerElement?.parentElement) {
      attackerElement.parentElement.style.transform = 'translate(0, 0)';
      attackerElement.parentElement.style.zIndex = '1';
    }
    await this.esperar(400);
    if (attackerElement?.parentElement) {
      attackerElement.parentElement.style.transition = '';
      attackerElement.parentElement.style.zIndex = '';
    }

    this.atacanteActivo = null;
    this.cdr.detectChanges();

    if (this.playerLifePoints <= 0 || this.cpuLifePoints <= 0) {
      this.registerResult();
    }

    if (isPlayerAttacker && this.modoJuego === 'online') {
      this.enviarSincronizacionDeEstado();
    }
  }

  private async ejecutarAtaqueCarta(
    atacanteUuid: string,
    objetivoUuid: string
  ): Promise<void> {
    // Auto-detección del origen sin depender de quién envió el evento
    const isPlayerAttacker = this.playerField.some((c) => c.uuid === atacanteUuid);
    const isCpuAttacker = this.cpuField.some((c) => c.uuid === atacanteUuid);

    if (!isPlayerAttacker && !isCpuAttacker) return;

    const campoAtacante = isPlayerAttacker ? this.playerField : this.cpuField;
    const campoObjetivo = isPlayerAttacker ? this.cpuField : this.playerField;
    const atacante = campoAtacante.find((c) => c.uuid === atacanteUuid);
    const objetivo = campoObjetivo.find((c) => c.uuid === objetivoUuid);
    if (!atacante || !objetivo) return;

    if (isPlayerAttacker) {
      if (atacante.enDefensa) {
        this.message = `${atacante.name} está en modo defensa y no puede atacar.`;
        return;
      }
      if (this.cardsThatAttackedThisTurn.has(atacante.uuid)) {
        this.message = `${atacante.name} ya atacó este turno.`;
        return;
      }
    }

    const attackerElement = document.querySelector(
      `[data-card-uuid="${atacante.uuid}"]`
    ) as HTMLElement;
    const targetElement = document.querySelector(
      `[data-card-uuid="${objetivo.uuid}"]`
    ) as HTMLElement;

    if (isPlayerAttacker && (!attackerElement || !targetElement)) {
      this.message = 'Error: No se encontraron las cartas en el DOM.';
      return;
    }

    if (attackerElement && targetElement) {
      const attackerRect = attackerElement.getBoundingClientRect();
      const targetRect = targetElement.getBoundingClientRect();
      const deltaX = targetRect.left - attackerRect.left;
      const deltaY = targetRect.top - attackerRect.top;

      this.atacanteActivo = atacante;
      this.objetivoActivo = objetivo;

      if (attackerElement.parentElement) {
        attackerElement.parentElement.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
        attackerElement.parentElement.style.zIndex = '1000';
        attackerElement.parentElement.style.transition = 'transform 0.3s ease-in-out';
      }

      this.cdr.detectChanges();
      await this.esperar(300);
    }

    const damageDealt = this.calcularDaño(atacante, objetivo, isCpuAttacker);

    if (objetivo.enDefensa) {
      if (damageDealt === 0) {
        this.message =
          isPlayerAttacker
            ? `¡El ataque fue bloqueado! ${objetivo.name} tiene ${objetivo.defense} DEF.`
            : `El rival no pudo romper la defensa de ${objetivo.name}.`;
      } else {
        objetivo.hp = Math.max(0, objetivo.hp - damageDealt);
        if (isPlayerAttacker) {
          this.onDamageDealt(damageDealt);
        } else {
          this.onDamageReceived(damageDealt);
        }
        this.message =
          isPlayerAttacker
            ? `${atacante.name} destruyó a ${objetivo.name} en defensa (${damageDealt} dmg).`
            : `El rival atacó a ${objetivo.name} en defensa (${damageDealt} dmg).`;
        if (objetivo.hp <= 0) {
          objetivo.enDefensa = false;
          if (targetElement) {
            targetElement.classList.add('is-defeated-flash');
          }
          this.cdr.detectChanges();
          await this.esperar(400);
          const targetIndex = campoObjetivo.findIndex((c) => c.uuid === objetivoUuid);
          if (targetIndex !== -1) {
            campoObjetivo.splice(targetIndex, 1);
            if (!isPlayerAttacker) {
              this.onCardLost();
            }
          }
        }
      }
    } else {
      objetivo.hp = Math.max(0, objetivo.hp - damageDealt);
      if (isPlayerAttacker) {
        this.onDamageDealt(damageDealt);
      } else {
        this.onDamageReceived(damageDealt);
      }
      this.message =
        isPlayerAttacker
          ? `${atacante.name} atacó a ${objetivo.name} y causó ${damageDealt} de daño.`
          : `El rival atacó a ${objetivo.name} con ${atacante.name} (${damageDealt} dmg).`;
      if (objetivo.hp <= 0) {
        if (isPlayerAttacker) {
          this.message = `${atacante.name} derrotó a ${objetivo.name}.`;
        }
        if (targetElement) {
          targetElement.classList.add('is-defeated-flash');
        }
        this.cdr.detectChanges();
        await this.esperar(400);
        const targetIndex = campoObjetivo.findIndex((c) => c.uuid === objetivoUuid);
        if (targetIndex !== -1) {
          campoObjetivo.splice(targetIndex, 1);
          if (!isPlayerAttacker) {
            this.onCardLost();
          }
        }
      }
    }

    if (isPlayerAttacker) {
      this.cardsThatAttackedThisTurn.add(atacante.uuid);
    }

    this.cdr.detectChanges();

    setTimeout(() => {
      if (this.objetivoActivo?.uuid === objetivoUuid) {
        this.objetivoActivo = null;
        this.cdr.detectChanges();
      }
    }, 800);

    if (attackerElement?.parentElement) {
      attackerElement.parentElement.style.transform = 'translate(0, 0)';
      attackerElement.parentElement.style.zIndex = '1';
      await this.esperar(400);
      attackerElement.parentElement.style.transition = '';
      attackerElement.parentElement.style.zIndex = '';
    }

    this.atacanteActivo = null;
    this.cdr.detectChanges();

    if (this.playerLifePoints <= 0 || this.cpuLifePoints <= 0) {
      this.registerResult();
    }

    if (isPlayerAttacker && this.modoJuego === 'online') {
      this.enviarSincronizacionDeEstado();
    }
  }

  togglePosicion(event?: Event, card?: PokemonCard): void {
    if (event) event.stopPropagation();

    const targetCard = card || this.selectedAttacker;
    if (this.estaBloqueadoPorConexion()) return;
    if (!targetCard || this.turn !== 'player' || !this.miTurno || this.isPaused) return;

    const enDefensa = !targetCard.enDefensa;

    const payload: OnlineMovePayload = {
      type: 'toggle_defense',
      cardUuid: targetCard.uuid,
      enDefensa,
      emisor: this.esHost ? 'host' : 'guest'
    };

    if (this.modoJuego === 'online' && this.partidaId) {
      void this.onlineGame.sendMove(this.partidaId, payload);
    }

    // Actualización local inmediata
    void this.ejecutarMovimiento(payload, false);

    if (!card) this.selectedAttacker = null;
  }

  private aplicarToggleDefensa(
    cardUuid: string | undefined,
    enDefensa: boolean | undefined,
    origen: MovimientoOrigen
  ): void {
    if (!cardUuid || enDefensa === undefined) return;

    const targetCard =
      origen === 'local'
        ? this.playerField.find((c) => c.uuid === cardUuid)
        : this.cpuField.find((c) => c.uuid === cardUuid);

    if (!targetCard) return;

    targetCard.enDefensa = enDefensa;
    if (origen === 'local' && enDefensa) {
      this.onCardDefMode();
    }

    this.message =
      origen === 'local'
        ? `${targetCard.name} cambió a modo ${enDefensa ? 'Defensa' : 'Ataque'}.`
        : `${targetCard.name} de ${this.nombreOponente} cambió a modo ${enDefensa ? 'Defensa' : 'Ataque'}.`;
    this.cdr.detectChanges();
  }

  finishTurn(isAuto: boolean = false): void {
    if ((this.turn !== 'player' || !this.miTurno) && !isAuto) return;

    if (this.playerLifePoints <= 0 || this.cpuLifePoints <= 0) {
      this.registerResult();
      return;
    }

    if (this.modoJuego === 'cpu') {
      this.finalizarTurnoCpu(isAuto);
      return;
    }

    this.finalizarTurno();
  }

  /** Solo modo CPU: autónomo, sin red ni juegoListo. */
  private finalizarTurnoCpu(isAuto: boolean): void {
    this.turn = 'cpu';
    this.cardsThatAttackedThisTurn.clear();
    this.hasDrawnThisTurn = false;
    this.hasSummonedThisTurn = false;
    if (this.timerInterval) clearInterval(this.timerInterval);
    if (!isAuto) this.message = 'Turno de la CPU.';
    this.mostrarBannerTurno();
    void this.ejecutarTurnoCPU();
  }

  finalizarTurno() {
    console.log('Botón presionado, enviando turno...');
    this.miTurno = false;
    this.onlineGame.enviarAccionJuego(this.partidaId as string, { tipo: 'cambio_turno' });
    this.cdr.detectChanges();
  }

  /** Solo modo CPU: lógica original de la IA, sin Realtime. */
  async ejecutarTurnoCPU(): Promise<void> {
    await this.esperar(1000);

    // 1. Fase de Robo: Robar hasta tener 5 cartas en mano
    while (this.cpuHand.length < 5 && this.cpuDeck.length > 0) {
      this.robarCartaCPU();
      await this.esperar(500);
      this.cdr.detectChanges();
    }

    // --- EVALUACIÓN DE POSICIÓN (Estrategia) ---
    const playerTotalAttack = this.playerField.reduce((sum, card) => sum + (card.enDefensa ? 0 : card.attack), 0);
    const cpuTotalAttack = this.cpuField.reduce((sum, card) => sum + (card.enDefensa ? 0 : card.attack), 0);
    const isHpLow = this.cpuLifePoints <= (4000 * 0.3); // Vida por debajo del 30%

    // Regla de Defensa: El Bot solo debe usar el 'Modo Defensa' si sus cartas en mano tienen un Ataque inferior a las cartas actuales del jugador en el campo, o si sus puntos de vida están por debajo del 30%.
    const cpuMaxHandAttack = this.cpuHand.length > 0 ? Math.max(...this.cpuHand.map(c => c.attack)) : 0;
    const playerMaxFieldPower = this.playerField.length > 0 ? Math.max(...this.playerField.map(p => p.enDefensa ? p.defense : p.attack)) : 0;
    const handIsWeaker = this.playerField.length > 0 && cpuMaxHandAttack < playerMaxFieldPower;
    const mustDefend = isHpLow || handIsWeaker;

    // 2. Cambio Estratégico de Posición (Dificultad Escalable)
    if (this.currentDifficulty !== 'Fácil') {
        // Experto: Lógica 'Agresiva' y prohibición de exceso de defensas
        if (this.currentDifficulty === 'Experto') {
            const cpuAttacking = this.cpuField.filter(c => !c.enDefensa);
            // Si no tiene cartas en modo ataque, buscará cambiar una de defensa a ataque
            if (cpuAttacking.length === 0) {
                const bestDefToAtk = this.cpuField.filter(c => c.enDefensa && c.attack > playerMaxFieldPower).sort((a, b) => b.attack - a.attack)[0];
                if (bestDefToAtk) {
                    bestDefToAtk.enDefensa = false;
                    this.message = `La CPU cambió a ${bestDefToAtk.name} a modo Ataque (Lógica Agresiva).`;
                    this.cdr.detectChanges();
                    await this.esperar(1000);
                }
            }
            // Prohibido: No más de 2 en defensa si hay espacio para invocar, a menos que sea necesario para sobrevivir (< 30% HP)
            if (!isHpLow && this.cpuField.length < 7) {
                const defendingCards = this.cpuField.filter(c => c.enDefensa);
                if (defendingCards.length > 2) {
                    const surplus = defendingCards.sort((a,b) => b.attack - a.attack).slice(0, defendingCards.length - 2);
                    for (let card of surplus) {
                        card.enDefensa = false;
                        this.message = `La CPU fuerza a ${card.name} a modo Ataque por límite de defensas.`;
                        this.cdr.detectChanges();
                        await this.esperar(1000);
                    }
                }
            }
        }

        // Difícil / Experto: Cambia cartas de defensa a ataque si ve oportunidad de eliminar
        for (let card of this.cpuField) {
            if (card.enDefensa) {
                let canKill = false;
                if (this.currentDifficulty === 'Difícil' || this.currentDifficulty === 'Experto') {
                    canKill = this.playerField.some(p => card.attack > (p.enDefensa ? p.defense : p.hp));
                }

                // Regla de Ataque: Si el Bot tiene carta con Ataque mayor a la defensa/ataque del jugador, prioriza atacar.
                if ((canKill || card.attack > playerMaxFieldPower) && !mustDefend) {
                    card.enDefensa = false;
                    this.message = `La CPU cambió a ${card.name} a modo Ataque para presionar.`;
                    this.cdr.detectChanges();
                    await this.esperar(1000);
                }
            }
        }
    }

    // 3. Fase Principal 1: Invocación
    if (this.cpuField.length < 7 && this.cpuHand.length > 0) {
        let cardToPlay: PokemonCard | null = null;

        if (this.currentDifficulty === 'Fácil') {
            // Fácil: Decisiones aleatorias 50/50
            const randomIdx = Math.floor(Math.random() * this.cpuHand.length);
            cardToPlay = this.cpuHand[randomIdx];
            cardToPlay.enDefensa = Math.random() > 0.5;
        } else if (this.currentDifficulty === 'Medio') {
            // Medio: Analiza si tiene ventaja. Si la tiene, ataca; si no, defiende.
            cardToPlay = [...this.cpuHand].sort((a, b) => b.attack - a.attack)[0];
            const hasAdvantage = (cpuTotalAttack + cardToPlay.attack) > playerTotalAttack;
            cardToPlay.enDefensa = !hasAdvantage;
        } else {
            // Difícil & Experto
            const canBeatEnemy = this.cpuHand.filter(c => c.attack > playerMaxFieldPower).sort((a, b) => b.attack - a.attack);

            if (canBeatEnemy.length > 0 && !mustDefend) {
                // Tiene con qué ganar la posición: la invoca en ataque
                cardToPlay = canBeatEnemy[0];
                cardToPlay.enDefensa = false;
            } else {
                // Debe defenderse o ninguna gana inmediatamente
                if (this.currentDifficulty === 'Experto' && this.cpuField.length >= 5 && !mustDefend) {
                    cardToPlay = null; // No satura el campo si no es necesario
                } else {
                    cardToPlay = [...this.cpuHand].sort((a, b) => b.defense - a.defense)[0];
                    cardToPlay.enDefensa = true;
                }
            }

            // Garantizar invocación si hay ventaja y no se ha seleccionado nada aún
            if (!cardToPlay && !mustDefend && this.cpuHand.length > 0 && this.cpuField.length < 7) {
                 cardToPlay = [...this.cpuHand].sort((a, b) => b.attack - a.attack)[0];
                 cardToPlay.enDefensa = false;
            }
        }

        if (cardToPlay) {
            this.cpuHand = this.cpuHand.filter(c => c.uuid !== cardToPlay!.uuid);
            this.cpuField = [...this.cpuField, cardToPlay];
            this.summonedCards.add(cardToPlay.uuid);
            this.message = `La CPU invocó a ${cardToPlay.name} en modo ${cardToPlay.enDefensa ? 'Defensa' : 'Ataque'}.`;
            this.cdr.detectChanges();
            await this.esperar(1000);
        }
    }

    // 4. Fase de Batalla: Acción Obligatoria de Ataque
    let attackers = this.cpuField.filter(c => !c.enDefensa);

    // Ordenar atacantes: los más fuertes primero en dif/exp, o aleatorio en Fácil
    if (this.currentDifficulty === 'Experto' || this.currentDifficulty === 'Difícil') {
        attackers = attackers.sort((a, b) => b.attack - a.attack);
    } else {
        attackers = attackers.sort(() => Math.random() - 0.5);
    }

    for (let attacker of attackers) {
        if (this.playerLifePoints <= 0) break;
        if (attacker.enDefensa) continue;

        if (this.playerField.length > 0) {
            let target: PokemonCard | null = null;

            if (this.currentDifficulty === 'Fácil') {
                target = this.playerField[Math.floor(Math.random() * this.playerField.length)];
            } else {
                // Buscar objetivos válidos (pueden recibir daño):
                // 1. Están en ataque.
                // 2. Están en defensa pero nuestro ataque rompe su defensa.
                const damagableTargets = this.playerField.filter(p => !p.enDefensa || attacker.attack > p.defense);

                if (damagableTargets.length > 0) {
                    if (this.currentDifficulty === 'Experto' || this.currentDifficulty === 'Difícil') {
                        // Prioriza destruir las cartas con mayor ataque del jugador.
                        target = damagableTargets.sort((a, b) => b.attack - a.attack)[0];
                    } else if (this.currentDifficulty === 'Medio') {
                        target = damagableTargets.sort((a, b) => a.hp - b.hp)[0];
                    }
                } else {
                    // Ningún objetivo puede ser dañado. La acción obligatoria exige no pasar turno sin atacar
                    // si hay oportunidad, pero aquí NO hay oportunidad de causar daño a cartas.
                    if (attacker.defense > attacker.attack) {
                        attacker.enDefensa = true;
                        this.message = `La CPU retrocedió a ${attacker.name} a Defensa al no poder causar daño.`;
                        this.cdr.detectChanges();
                        await this.esperar(1000);
                        continue;
                    }
                }
            }

            if (target) {
                // Acción Obligatoria: Si tiene cartas en ataque y el jugador tiene carta débil, debe atacar SIEMPRE.
                await this.cpuAttackCard(attacker, target);
                await this.esperar(1000);
            }

        } else {
            // Acción Obligatoria: Campo vacío, ataque directo SIEMPRE.
            await this.cpuAttackFace(attacker);
            await this.esperar(1000);
        }
    }

    this.iniciarTurnoJugador();
  }

  private async cpuAttackCard(attacker: PokemonCard, target: PokemonCard): Promise<void> {
    const attackerElement = document.querySelector(`[data-card-uuid="${attacker.uuid}"]`) as HTMLElement;
    const targetElement = document.querySelector(`[data-card-uuid="${target.uuid}"]`) as HTMLElement;

    if (!attackerElement || !targetElement) return;

    const attackerRect = attackerElement.getBoundingClientRect();
    const targetRect = targetElement.getBoundingClientRect();
    const deltaX = targetRect.left - attackerRect.left;
    const deltaY = targetRect.top - attackerRect.top;

    this.atacanteActivo = attacker;
    this.objetivoActivo = target;

    if (attackerElement.parentElement) {
      attackerElement.parentElement.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
      attackerElement.parentElement.style.zIndex = '1000';
      attackerElement.parentElement.style.transition = 'transform 0.3s ease-in-out';
    }

    this.cdr.detectChanges();
    await this.esperar(300);

    const damageDealt = this.calcularDaño(attacker, target, true);

    if (target.enDefensa) {
      if (damageDealt === 0) {
        this.message = `¡El ataque fue bloqueado! ${target.name} tiene ${target.defense} DEF.`;
      } else {
        target.hp = Math.max(0, target.hp - damageDealt);
        this.onDamageReceived(damageDealt);
        this.message = `La CPU destruyó a ${target.name} en defensa (${damageDealt} dmg).`;
        if (target.hp <= 0) {
          target.enDefensa = false;
          this.onCardLost();
          if (targetElement) {
            targetElement.classList.add('is-defeated-flash');
          }
          this.cdr.detectChanges();
          await this.esperar(400);

          const targetIndex = this.playerField.findIndex((item) => item.uuid === target.uuid);
          if (targetIndex !== -1) {
            this.playerField.splice(targetIndex, 1);
          }
        }
      }
    } else {
      target.hp = Math.max(0, target.hp - damageDealt);
      this.onDamageReceived(damageDealt);
      this.message = `La CPU atacó a ${target.name} con ${attacker.name} y causó ${damageDealt} de daño.`;
      if (target.hp <= 0) {
        this.message = `La CPU derrotó a ${target.name}.`;
        this.onCardLost();
        if (targetElement) {
          targetElement.classList.add('is-defeated-flash');
        }
        this.cdr.detectChanges();
        await this.esperar(400);

        const targetIndex = this.playerField.findIndex((item) => item.uuid === target.uuid);
        if (targetIndex !== -1) {
          this.playerField.splice(targetIndex, 1);
        }
      }
    }

    this.cdr.detectChanges();

    const targetUuid = target.uuid;
    setTimeout(() => {
      if (this.objetivoActivo?.uuid === targetUuid) {
        this.objetivoActivo = null;
        this.cdr.detectChanges();
      }
    }, 800);

    if (attackerElement.parentElement) {
      attackerElement.parentElement.style.transform = 'translate(0, 0)';
      attackerElement.parentElement.style.zIndex = '1';
    }

    this.cdr.detectChanges();
    await this.esperar(400);

    if (attackerElement.parentElement) {
      attackerElement.parentElement.style.transition = '';
      attackerElement.parentElement.style.zIndex = '';
    }

    this.atacanteActivo = null;
    this.cdr.detectChanges();
  }

  private async cpuAttackFace(attacker: PokemonCard): Promise<void> {
    const attackerElement = document.querySelector(`[data-card-uuid="${attacker.uuid}"]`) as HTMLElement;
    const targetElement = document.querySelector(`.player-profile-absolute .ai-profile-section`) as HTMLElement;

    if (attackerElement && targetElement) {
        const attackerRect = attackerElement.getBoundingClientRect();
        const targetRect = targetElement.getBoundingClientRect();
        const deltaX = targetRect.left + targetRect.width / 2 - (attackerRect.left + attackerRect.width / 2);
        const deltaY = targetRect.top + targetRect.height / 2 - (attackerRect.top + attackerRect.height / 2);

        if (attackerElement.parentElement) {
            attackerElement.parentElement.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
            attackerElement.parentElement.style.zIndex = '1000';
            attackerElement.parentElement.style.transition = 'transform 0.3s ease-in-out';
        }
    }

    this.atacanteActivo = attacker;
    this.cdr.detectChanges();
    await this.esperar(300);

    const damageDealt = this.calcularDañoDirecto(attacker, true);
    this.actualizarVida(-damageDealt, 'player');
    this.onDamageReceived(damageDealt);
    this.message = `La CPU atacó directamente con ${attacker.name} y causó ${damageDealt} de daño. Tú: ${this.playerLifePoints} LP`;
    this.cdr.detectChanges();

    if (attackerElement && attackerElement.parentElement) {
        attackerElement.parentElement.style.transform = 'translate(0, 0)';
        attackerElement.parentElement.style.zIndex = '1';
    }

    await this.esperar(400);

    if (attackerElement && attackerElement.parentElement) {
        attackerElement.parentElement.style.transition = '';
        attackerElement.parentElement.style.zIndex = '';
    }

    this.atacanteActivo = null;
    this.cdr.detectChanges();
  }

  private iniciarTurnoJugador(startTime?: number): void {
    if (this.playerLifePoints <= 0 || this.cpuLifePoints <= 0) {
      this.registerResult();
      return;
    }

    this.turn = 'player';
    this.miTurno = true;
    this.cardsThatAttackedThisTurn.clear();
    this.hasDrawnThisTurn = false;
    this.hasSummonedThisTurn = false;
    this.message = 'Tu turno. Roba, invoca o ataca.';
    this.mostrarBannerTurno();
    this.reiniciarTemporizador(startTime);
  }

  private drawToHand(deck: PokemonCard[], hand: PokemonCard[], amount: number): void {
    for (let index = 0; index < amount; index += 1) {
      const next = deck.shift();
      if (next) {
        hand.push(next);
      }
    }
  }

  private buildDemoCards(): PokemonCard[] {
    return [
      { id: 1, uuid: 'demo-bulbasaur', name: 'BULBASAUR', hp: 980, attack: 760, defense: 720, image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/1.png', types: ['grass'], specialAbility: 'Esporas', rarity: 'Común', description: 'Pokémon inicial con defensa alta.', level: 5 },
      { id: 4, uuid: 'demo-charmander', name: 'CHARMANDER', hp: 900, attack: 820, defense: 640, image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/4.png', types: ['fire'], specialAbility: 'Llamarada', rarity: 'Raro', description: 'Pokémon tipo fuego con gran ataque.', level: 8 },
      { id: 7, uuid: 'demo-squirtle', name: 'SQUIRTLE', hp: 960, attack: 700, defense: 820, image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/7.png', types: ['water'], specialAbility: 'Pistola de agua', rarity: 'Común', description: 'Pokémon acuático con buena resistencia.', level: 6 },
      { id: 25, uuid: 'demo-pikachu', name: 'PIKACHU', hp: 880, attack: 860, defense: 620, image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/25.png', types: ['electric'], specialAbility: 'Impactrueno', rarity: 'Épico', description: 'Pokémon eléctrico con ataques rápidos.', level: 10 },
      { id: 150, uuid: 'demo-mewtwo', name: 'MEWTWO', hp: 1120, attack: 980, defense: 780, image: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/150.png', types: ['psychic'], specialAbility: 'Psíquico', rarity: 'Legendario', description: 'Pokémon legendario con poder psíquico.', level: 15 },
    ];
  }

  private createDeck(cards: PokemonCard[]): PokemonCard[] {
    return [...cards].map((card, index) => ({
      ...card,
      uuid: `battle-${card.id}-${index}-${Math.random()}`,
    })).sort(() => Math.random() - 0.5);
  }

  private registerResult(): void {
    if (this.timerInterval) clearInterval(this.timerInterval);

    let winner = this.playerLifePoints <= 0 ? 'CPU' : this.nombreJugador;
    if (this.modoJuego === 'online') {
      if (this.estadoPartida && this.estadoPartida.ganador) {
        winner = this.estadoPartida.ganador;
      } else {
        winner = this.playerLifePoints <= 0 ? this.nombreOponenteOnline : this.nombreJugador;
      }
    }
    this.winnerName = winner;
    this.showGameOverModal = true;
    this.isPaused = true;

    // 1. Guardamos en SQLite
    this.sqliteService.saveHistory({
      id: `${Date.now()}`,
      winner: this.modoJuego === 'online' ? winner : (winner === 'CPU' ? 'CPU' : 'Jugador'),
      playerLife: this.playerLifePoints,
      cpuLife: this.cpuLifePoints,
      date: new Date().toISOString(),
    });

    this.message = this.playerLifePoints <= 0 ? '¡Has sido derrotado!' : '¡Felicidades, eres el Duel King!';
    this.cdr.detectChanges();

    // 2. Guardamos en Supabase (El Trigger)
    // Agregamos un log para confirmar que estamos enviando datos
    console.log('Finalizando partida, enviando stats:', this.currentMatchStats);

    this.guardarEstadisticasSupabase(winner).catch((err) =>
      console.warn('No se pudieron guardar estadísticas en Supabase:', err)
    );
  }

  private async guardarEstadisticasSupabase(winner: string): Promise<void> {
  try {
    await this.supabaseService.registrarEstadisticasPartida({
      ganador: winner,
      dano_causado: this.currentMatchStats.damageDealt,
      dano_recibido: this.currentMatchStats.damageReceived,
      cartas_colocadas: this.currentMatchStats.cardsPlaced,
      cartas_perdidas: this.currentMatchStats.cardsLost,
      cartas_modo_defensa: this.currentMatchStats.cardsDefMode,
      partida_tipo: this.modoJuego === 'online' ? 'online' : 'cpu',
    });
    console.log('Estadísticas guardadas en Supabase.');
  } catch (err) {
    console.warn('Error al guardar estadísticas:', err);
  }
}

  trackByCard(index: number, card: any): string {
    return card.id;
  }
}
