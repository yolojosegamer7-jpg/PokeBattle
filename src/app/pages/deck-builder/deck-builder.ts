import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PokemonCard, PokeapiService } from '../../services/pokeapi';
import { SqliteService } from '../../services/sqlite';
import { PokemonCardComponent } from '../../components/pokemon-card/pokemon-card';
import { DeckService } from '../../services/deck.service';
import { SupabaseService } from '../../services/supabase.service';

@Component({
  selector: 'app-deck-builder',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PokemonCardComponent],
  templateUrl: './deck-builder.html',
  styleUrl: './deck-builder.css',
})
export class DeckBuilder implements OnInit {
  cards: PokemonCard[] = [];
  allCards: PokemonCard[] = [];
  selectedCards: PokemonCard[] = [];
  mazosGuardados: any[] = [];
  nombreNuevoMazo: string = '';
  message = '';
  activeFilter: string = '';
  activeDeckName: string = '';

  constructor(
    private pokeapiService: PokeapiService,
    private sqliteService: SqliteService,
    private deckService: DeckService,
    private supabaseService: SupabaseService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    console.log('Iniciando carga de componentes...');
    this.activeDeckName = localStorage.getItem('pokebattle_active_deck') || '';

    try {
      // 1. Cargar EXCLUSIVAMENTE Pokémon de la 9na generación (IDs 906–1025)
      console.log('Cargando Pokémon Gen 9 (IDs 906–1025)...');
      try {
        const gen9Promises: Promise<PokemonCard | null>[] = [];
        for (let i = 906; i <= 1025; i++) {
          gen9Promises.push(this.pokeapiService.getPokemon(i));
        }

        const results = await Promise.allSettled(gen9Promises);
        this.allCards = results
          .filter(
            (r): r is PromiseFulfilledResult<PokemonCard> =>
              r.status === 'fulfilled' && r.value !== null
          )
          .map((r) => r.value);

        this.cards = [...this.allCards];
        console.log(`Cartas Gen 9 cargadas: ${this.allCards.length}`);

        this.activeFilter = 'Común';
        this.filtrarPorRareza('Común');
      } catch (error) {
        console.error('Error cargando cartas de Gen 9:', error);
      }

      // 2. Sincronizar y cargar mazos persistentes desde Supabase
      console.log('Sincronizando mazos desde Supabase...');
      try {
        const mazosNube = await this.supabaseService.getMazosPersistentes();
        if (mazosNube && mazosNube.length > 0) {
          this.mazosGuardados = mazosNube.map((m) => {
            const cartasReconstruidas = m.cartas.map((idStr: string) => {
              const found = this.allCards.find((c) => c.uuid === idStr);
              return found ? found : this.allCards[0];
            });
            return { nombre: m.nombre, cartas: cartasReconstruidas };
          });
          this.sqliteService.saveDecksList(this.mazosGuardados);
        } else {
          this.mazosGuardados = this.sqliteService.loadDecksList() || [];
        }
        console.log(`Mazos sincronizados: ${this.mazosGuardados.length}`);
        this.cdr.detectChanges();
      } catch (error) {
        console.error('Error cargando mazos desde Supabase:', error);
        this.mazosGuardados = this.sqliteService.loadDecksList() || [];
      }

      // 3. Cargar mazo activo
      console.log('Cargando mazo activo...');
      try {
        if (this.activeDeckName) {
          const activeMazo = this.mazosGuardados.find(
            (m) => m.nombre === this.activeDeckName
          );
          if (activeMazo) {
            this.selectedCards = [...activeMazo.cartas].slice(0, 40);
          } else {
            this.selectedCards = this.sqliteService.loadDeck().slice(0, 40);
          }
        } else {
          this.selectedCards = this.sqliteService.loadDeck().slice(0, 40);
        }
        console.log('Mazo activo cargado.');
        this.cdr.detectChanges();
      } catch (error) {
        console.error('Error cargando mazo activo:', error);
      }
    } catch (generalError) {
      console.error('Error crítico en el proceso de carga:', generalError);
    }
  }

  buscarCarta(event: Event): void {
    const input = (event.target as HTMLInputElement).value.toLowerCase();
    if (!input) {
      this.filtrarPorRareza(this.activeFilter);
      return;
    }
    this.cards = this.allCards.filter((card) =>
      card.name.toLowerCase().includes(input)
    );
  }

  filtrarPorRareza(rareza: string): void {
    this.activeFilter = rareza;
    const filtradas = this.allCards
      .filter((card) => card.rarity === rareza)
      .sort((a, b) => (a.hp || 0) - (b.hp || 0));
    this.cards = filtradas;
    this.cdr.detectChanges();
  }

  toggleCard(card: PokemonCard): void {
    const exists = this.selectedCards.some((item) => item.uuid === card.uuid);
    if (exists) {
      this.selectedCards = this.selectedCards.filter(
        (item) => item.uuid !== card.uuid
      );
      this.message = 'Carta removida del mazo.';
      return;
    }
    if (this.selectedCards.length >= 40) {
      this.message = 'Solo puedes tener 40 cartas en el mazo.';
      return;
    }
    this.selectedCards = [...this.selectedCards, card];
    this.message = `${card.name} añadida al mazo.`;
  }

  async guardarMazo(): Promise<void> {
    if (!this.nombreNuevoMazo.trim()) {
      this.message = 'Por favor, ingresa un nombre para el mazo.';
      return;
    }
    if (this.selectedCards.length === 0) {
      this.message = 'El mazo debe tener al menos 1 carta.';
      return;
    }

    const nuevoMazo = {
      nombre: this.nombreNuevoMazo.trim(),
      cartas: [...this.selectedCards],
    };

    const index = this.mazosGuardados.findIndex(
      (m) => m.nombre === nuevoMazo.nombre
    );
    if (index !== -1) {
      this.mazosGuardados[index] = nuevoMazo;
    } else {
      this.mazosGuardados.push(nuevoMazo);
    }

    this.sqliteService.saveDecksList(this.mazosGuardados);
    this.sqliteService.saveDeck(this.selectedCards);

    try {
      await this.supabaseService.guardarMazoPersistente(nuevoMazo);
      this.message = 'Mazo guardado y sincronizado con Supabase.';
    } catch (error) {
      console.error('Error al subir a Supabase:', error);
      this.message = 'Guardado localmente, error al sincronizar con la nube.';
    }

    this.nombreNuevoMazo = '';
    this.cdr.detectChanges();
  }

  async generarMazoAleatorio(): Promise<void> {
    if (this.allCards.length === 0) return;

    const randomDeck: PokemonCard[] = [];
    const pool = [...this.allCards];
    for (let i = 0; i < 40 && pool.length > 0; i++) {
      const randIdx = Math.floor(Math.random() * pool.length);
      randomDeck.push(pool[randIdx]);
      pool.splice(randIdx, 1);
    }

    this.selectedCards = randomDeck;
    this.nombreNuevoMazo = `Mazo Aleatorio ${Math.floor(Math.random() * 1000)}`;
    this.message = 'Mazo aleatorio generado.';

    await this.guardarMazo();
  }

  setMazoActivo(mazo: any): void {
    this.activeDeckName = mazo.nombre;
    localStorage.setItem('pokebattle_active_deck', mazo.nombre);
    this.selectedCards = [...mazo.cartas].slice(0, 40);
    this.sqliteService.saveDeck(this.selectedCards);
    this.message = `¡Mazo activo! Jugarás con "${mazo.nombre}".`;
    this.cdr.detectChanges();
  }

  eliminarMazo(index: number): void {
    this.mazosGuardados.splice(index, 1);
    this.sqliteService.saveDecksList(this.mazosGuardados);
    this.message = 'Mazo eliminado.';
  }

  trackByCard(index: number, card: PokemonCard): string {
    return card.uuid;
  }
}
