import { Injectable } from '@angular/core';
import { PokemonCard } from './pokeapi';

interface MatchHistoryEntry {
  id: string;
  winner: string;
  playerLife: number;
  cpuLife: number;
  date: string;
}

@Injectable({
  providedIn: 'root',
})
export class SqliteService {
  private readonly userKey = 'pokebattle-user';
  private readonly deckKey = 'pokebattle-deck';
  private readonly historyKey = 'pokebattle-history';

  saveUsername(username: string): void {
    this.write(this.userKey, username.trim());
  }

  loadUsername(): string | null {
    return this.read<string>(this.userKey);
  }

  saveDeck(cards: PokemonCard[]): void {
    this.write(this.deckKey, cards);
  }

  loadDeck(): PokemonCard[] {
    return this.read<PokemonCard[]>(this.deckKey) ?? [];
  }

  saveDecksList(decks: any[]): void {
    this.write(this.deckKey + '-list', decks);
  }

  loadDecksList(): any[] {
    return this.read<any[]>(this.deckKey + '-list') ?? [];
  }

  saveHistory(entry: MatchHistoryEntry): void {
    const current = this.loadHistory();
    current.unshift(entry);
    this.write(this.historyKey, current.slice(0, 8));
  }

  loadHistory(): MatchHistoryEntry[] {
    return this.read<MatchHistoryEntry[]>(this.historyKey) ?? [];
  }

  private read<T>(key: string): T | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    const value = localStorage.getItem(key);
    if (!value) {
      return null;
    }

    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  private write<T>(key: string, value: T): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    localStorage.setItem(key, JSON.stringify(value));
  }
}
