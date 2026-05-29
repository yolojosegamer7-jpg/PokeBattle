import { Injectable } from '@angular/core';

export interface PokemonCard {
  id: number;
  uuid: string;
  name: string;
  hp: number;
  attack: number;
  defense: number;
  image: string;
  types: string[];
  specialAbility: string;
  rarity: string;
  description: string;
  level: number;
  enDefensa?: boolean;
  color?: string;
}

@Injectable({
  providedIn: 'root',
})
export class PokeapiService {
  
  // Método maestro para obtener un Pokémon por ID y devolverlo ya parseado
  async getPokemon(id: number): Promise<PokemonCard | null> {
    try {
      const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
      if (!response.ok) return null;
      const detail = await response.json();
      return this.parsePokemonData(detail, id);
    } catch (e) {
      console.error(`Error cargando Pokémon ID ${id}:`, e);
      return null;
    }
  }

  // Carga específica de Gen 9 (IDs 906 al 1025) en paralelo
  async fetchGen9Cards(): Promise<PokemonCard[]> {
    const promises: Promise<PokemonCard | null>[] = [];
    for (let i = 906; i <= 1025; i++) {
      promises.push(this.getPokemon(i));
    }
    const results = await Promise.allSettled(promises);
    return results
      .filter(
        (r): r is PromiseFulfilledResult<PokemonCard> =>
          r.status === 'fulfilled' && r.value !== null
      )
      .map((r) => r.value);
  }

  // Función auxiliar para convertir JSON a nuestro formato
  private parsePokemonData(detail: any, index: number): PokemonCard {
    const attack = (detail.stats?.find((s: any) => s.stat.name === 'attack')?.base_stat || 50) * 10;
    const defense = (detail.stats?.find((s: any) => s.stat.name === 'defense')?.base_stat || 50) * 10;
    const hp = (detail.stats?.find((s: any) => s.stat.name === 'hp')?.base_stat || 50) * 10;
    const rarity = this.pickRarity(attack + defense);
    const firstAbility = detail.abilities?.[0]?.ability?.name?.replace(/-/g, ' ') ?? 'Poder oculto';

    return {
      id: detail.id,
      uuid: `gen9-${detail.id}-${Math.random()}`,
      name: detail.name.toUpperCase(),
      hp,
      attack,
      defense,
      image: detail.sprites.other?.['official-artwork']?.front_default || detail.sprites.front_default,
      types: detail.types.map((item: { type: { name: string } }) => item.type.name),
      specialAbility: this.formatAbility(firstAbility),
      rarity,
      description: `Pokémon ID ${detail.id}`,
      level: Math.max(1, Math.round(detail.id / 10)),
      color: this.getRarityColor(rarity)
    };
  }

  private formatAbility(value: string): string {
    return value.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  public pickRarity(statSum: number): string {
    if (statSum >= 2000) return 'Legendario';
    if (statSum >= 1600) return 'Épico';
    if (statSum >= 1200) return 'Raro';
    return 'Común';
  }

  public getRarityColor(rarity: string): string {
    switch (rarity) {
      case 'Legendario': return '#FFD700'; // Dorado/Amarillo
      case 'Épico': return '#800080';      // Morado
      case 'Raro': return '#FFA500';       // Naranja
      case 'Común': 
      default: return '#808080';           // Gris
    }
  }
}