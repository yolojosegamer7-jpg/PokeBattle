import { Component, OnInit, ChangeDetectorRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PokemonCard, PokeapiService } from '../../services/pokeapi';
import { PokemonCardComponent } from '../../components/pokemon-card/pokemon-card';

export type SortKey =
  | 'attack-desc' | 'attack-asc'
  | 'defense-desc' | 'defense-asc'
  | 'hp-desc' | 'hp-asc'
  | 'rarity';

@Component({
  selector: 'app-catalogo',
  standalone: true,
  imports: [CommonModule, RouterLink, PokemonCardComponent],
  templateUrl: './catalogo.html',
  styleUrls: ['./catalogo.css'],
})
export class CatalogoComponent implements OnInit {
  cards: PokemonCard[] = [];
  isLoading = false;
  hasError = false;
  loadedCount = 0;
  readonly totalCount = 120;
  readonly skeletons = Array.from({ length: 20 }, (_, i) => i);

  // Ordenamiento
  sortMenuOpen = false;
  currentSort: SortKey | null = null;

  readonly sortOptions: { key: SortKey; label: string }[] = [
    { key: 'attack-desc',  label: '⚔ Daño: Mayor → Menor'    },
    { key: 'attack-asc',   label: '⚔ Daño: Menor → Mayor'    },
    { key: 'defense-desc', label: '🛡 Defensa: Mayor → Menor' },
    { key: 'defense-asc',  label: '🛡 Defensa: Menor → Mayor' },
    { key: 'hp-desc',      label: '❤ HP: Mayor → Menor'      },
    { key: 'hp-asc',       label: '❤ HP: Menor → Mayor'      },
    { key: 'rarity',       label: '✦ Rareza: Común → Legendario' },
  ];

  private readonly rarityOrder: Record<string, number> = {
    'Común': 1, 'Raro': 2, 'Épico': 3, 'Legendario': 4,
  };

  constructor(
    private pokeapiService: PokeapiService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    await this.cargarCartas();
  }

  // Cierra el menú al hacer clic fuera
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.sort-container')) {
      this.sortMenuOpen = false;
    }
  }

  async cargarCartas(): Promise<void> {
    this.isLoading = true;
    this.hasError = false;
    this.cards = [];
    this.loadedCount = 0;
    this.currentSort = null;

    const promises = [];
    for (let i = 906; i <= 1025; i++) {
      promises.push(
        this.pokeapiService.getPokemon(i).then((card) => {
          if (card) {
            this.cards = [...this.cards, card];
          }
          this.loadedCount++;
          if (this.loadedCount % 10 === 0 || this.loadedCount === this.totalCount) {
            this.cdr.detectChanges();
          }
        })
      );
    }

    try {
      await Promise.allSettled(promises);
      if (this.cards.length === 0) {
        this.hasError = true;
      }
    } catch (error) {
      console.error('Error cargando catálogo Gen 9:', error);
      this.hasError = true;
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  toggleSortMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.sortMenuOpen = !this.sortMenuOpen;
  }

  applySort(key: SortKey): void {
    this.currentSort = key;
    this.sortMenuOpen = false;

    const sorted = [...this.cards];

    switch (key) {
      case 'attack-desc':  sorted.sort((a, b) => b.attack  - a.attack);  break;
      case 'attack-asc':   sorted.sort((a, b) => a.attack  - b.attack);  break;
      case 'defense-desc': sorted.sort((a, b) => b.defense - a.defense); break;
      case 'defense-asc':  sorted.sort((a, b) => a.defense - b.defense); break;
      case 'hp-desc':      sorted.sort((a, b) => b.hp      - a.hp);      break;
      case 'hp-asc':       sorted.sort((a, b) => a.hp      - b.hp);      break;
      case 'rarity':
        sorted.sort((a, b) =>
          (this.rarityOrder[a.rarity] ?? 0) - (this.rarityOrder[b.rarity] ?? 0)
        );
        break;
    }

    this.cards = sorted;
    this.cdr.detectChanges();
  }

  getSortLabel(): string {
    return this.sortOptions.find(o => o.key === this.currentSort)?.label ?? '';
  }

  trackByCard(index: number, card: PokemonCard): string {
    return card.uuid;
  }
}
