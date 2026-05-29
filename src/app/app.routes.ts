import { Routes } from '@angular/router';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Home } from './pages/home/home';
import { MainMenu } from './pages/main-menu/main-menu';
import { DeckBuilder } from './pages/deck-builder/deck-builder';
import { GameScreenComponent } from './pages/game-screen/game-screen';
import { LoginComponent } from './pages/login/login';
import { CatalogoComponent } from './pages/catalogo/catalogo';
import { PuntajesComponent } from './pages/puntajes/puntajes';

// Componente Reglas
@Component({
  selector: 'app-rules',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="content-page">
      <div class="content-container">
        <h1 class="page-title">REGLAS DEL JUEGO</h1>
        <div class="content-scroll">
          <div class="content-body">
            <div class="rule-section">
              <h2 class="section-title">1. Preparación y Decks:</h2>
              <p>Deck Principal: De 40 cartas. Máximo de 3 copias de la misma carta.</p>
            </div>

            <div class="rule-section">
      <h2 class="section-title">2. Estructura del Turno:</h2>
      <p>Fase de Roba: Robas 1 carta al inicio de tu turno.</p>
      <p>Fase de Acción: Puedes invocar un Pokémon al campo, cambiar su posición o activar su Habilidad.</p>
      <p>Fase de Ataque: Declaras ataques contra Pokémon rivales. Si el campo enemigo está vacío, atacas directo a sus HP.</p>
    </div>

    <div class="rule-section">
      <h2 class="section-title">3. Combate y Daño:</h2>
      <p>Ataque vs. Ataque: El Pokémon con mayor ATK gana; el perdedor es retirado del campo. La diferencia de poder se resta a los HP totales.</p>
      <p>Ataque vs. Defensa: Si tu ATK supera la DEF del rival, el Pokémon defensor es retirado. Si tu ATK es menor a su DEF, tu Pokémon recibe el daño de la diferencia.</p>
    </div>

    <div class="rule-section">
      <h2 class="section-title">4. Habilidades Pokémon:</h2>
      <p>Cada Pokémon posee una Habilidad única (curación, daño extra o reducción de daño). Puedes activarla durante tu turno para obtener ventaja estratégica.</p>
    </div>
          </div>
        </div>
        <div class="fixed-footer">
          <button class="back-btn" routerLink="/menu">VOLVER AL MENÚ</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .content-page {
      height: 100vh;
      width: 100vw;
      background: linear-gradient(135deg, rgba(0, 15, 30, 0.9), rgba(2, 8, 15, 0.95));
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      position: relative;
      overflow: hidden;
    }

    .content-page::before {
      content: '';
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        90deg,
        transparent,
        transparent 2px,
        rgba(255, 0, 255, 0.03) 2px,
        rgba(255, 0, 255, 0.03) 4px
      );
      pointer-events: none;
      z-index: 1;
    }

    .content-container {
      position: relative;
      z-index: 2;
      background: rgba(2, 8, 15, 0.85);
      border: 3px solid #ff00ff;
      border-radius: 12px;
      padding: 0;
      max-width: 700px;
      height: 80vh;
      max-height: 80vh;
      backdrop-filter: blur(8px);
      box-shadow: 0 0 10px #ff00ff, 0 0 20px #ff00ff;
      display: flex;
      flex-direction: column;
    }

    .page-title {
      color: #ff00ff;
      text-align: center;
      font-size: 2.2rem;
      margin: 30px 0 20px 0;
      text-shadow: 0 0 20px #ff00ff;
      letter-spacing: 3px;
      padding: 0 30px;
      flex-shrink: 0;
    }

    .content-scroll {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 0 30px;
      scroll-behavior: smooth;
    }

    /* Scrollbar cyberpunk neon */
    .content-scroll::-webkit-scrollbar {
      width: 10px;
    }

    .content-scroll::-webkit-scrollbar-track {
      background: rgba(255, 0, 255, 0.1);
      border-radius: 10px;
    }

    .content-scroll::-webkit-scrollbar-thumb {
      background: linear-gradient(180deg, #ff00ff, #00ffff);
      border-radius: 10px;
      box-shadow: 0 0 10px rgba(255, 0, 255, 0.6);
    }

    .content-scroll::-webkit-scrollbar-thumb:hover {
      background: linear-gradient(180deg, #00ffff, #ff00ff);
      box-shadow: 0 0 15px rgba(0, 255, 255, 0.8);
    }

    .content-body {
      color: #ffffff;
      line-height: 2;
      font-size: 0.95rem;
      margin-bottom: 20px;
    }

    .rule-section {
      margin-bottom: 35px;
      padding-bottom: 20px;
      border-bottom: 1px solid rgba(255, 0, 255, 0.3);
    }

    .rule-section:last-child {
      border-bottom: none;
    }

    .section-title {
      color: #ff00ff;
      font-size: 1.3rem;
      margin: 0 0 12px 0;
      text-shadow: 0 0 10px #ff00ff;
      letter-spacing: 1px;
    }

    .rule-section p {
      color: #00ffff;
      text-shadow: 0 0 5px rgba(0, 255, 255, 0.5);
      margin: 8px 0;
    }

    .fixed-footer {
      padding: 20px 30px 30px 30px;
      background: rgba(2, 8, 15, 0.95);
      border-top: 1px solid rgba(255, 0, 255, 0.3);
      border-radius: 0 0 12px 12px;
      flex-shrink: 0;
    }

    .back-btn {
      width: 100%;
      padding: 16px;
      background: #ff00ff;
      border: none;
      border-radius: 8px;
      color: #ffffff;
      font-weight: bold;
      cursor: pointer;
      font-size: 1.1rem;
      letter-spacing: 2px;
      transition: all 0.3s ease;
      box-shadow: 0 0 10px #ff00ff, 0 0 20px #ff00ff;
    }

    .back-btn:hover {
      background: #00ffff;
      box-shadow: 0 0 10px #00ffff, 0 0 20px #00ffff;
      transform: scale(1.02);
      color: #040d17;
    }
  `]
})
class RulesComponent {}

// Componente Créditos
@Component({
  selector: 'app-credits',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="content-page">
      <div class="content-container">
        <div class="content-scroll">
          <h1 class="page-title">CRÉDITOS</h1>

          <div class="content-body">
            <div class="credit-section">
              <h2 class="section-label">PRÁCTICA ACADÉMICA</h2>
              <p class="project-title">PokéBattle: Juego Integrador de Estrategia</p>
              <p class="project-desc">Proyecto integrador desarrollado como práctica académica en desarrollo de aplicaciones web con Angular.</p>
            </div>

            <div class="credit-section info-card">
              <div class="info-row">
                <span class="info-label">📝 ALUMNO:</span>
                <span class="info-value">Jose Antonio Yañez Peña</span>
              </div>
              <div class="info-row">
                <span class="info-label">🎓 CARRERA:</span>
                <span class="info-value">Ingeniería Informática</span>
              </div>
              <div class="info-row">
                <span class="info-label">🏫 INSTITUCIÓN:</span>
                <span class="info-value">Tecnológico de Estudios Superiores de Ecatepec (TESE)</span>
              </div>
            </div>

            <div class="credit-section">
              <h2 class="section-label">🙏 AGRADECIMIENTOS</h2>
              <p class="thanks-text">
                Expresamos sinceros agradecimientos a nuestros mentores y compañeros de carrera por el valioso apoyo y orientación brindada durante el desarrollo de este proyecto integrador. Sus sugerencias, retroalimentación constructiva y colaboración fueron fundamentales para alcanzar los objetivos académicos propuestos.
              </p>
              <p class="thanks-text">
                Este proyecto refleja el trabajo dedicado en la aplicación de conceptos de desarrollo frontend, arquitectura de componentes, gestión de estado y diseño de interfaz de usuario moderna.
              </p>
            </div>

            <div class="credit-section">
              <h2 class="section-label">⚙️ TECNOLOGÍAS UTILIZADAS</h2>
              <div class="tech-grid">
                <div class="tech-badge">Angular</div>
                <div class="tech-badge">TypeScript</div>
                <div class="tech-badge">RxJS</div>
                <div class="tech-badge">CSS3</div>
                <div class="tech-badge">Supabase</div>
                <div class="tech-badge">SQLite</div>
              </div>
            </div>
          </div>
        </div>
        <button class="back-btn" routerLink="/menu">VOLVER AL MENÚ</button>
      </div>
    </div>
  `,
  styles: [`
    .content-page {
      height: 100vh;
      width: 100vw;
      background: linear-gradient(135deg, rgba(0, 15, 30, 0.9), rgba(2, 8, 15, 0.95));
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      position: relative;
      overflow: hidden;
    }

    .content-page::before {
      content: '';
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        90deg,
        transparent,
        transparent 2px,
        rgba(255, 0, 255, 0.03) 2px,
        rgba(255, 0, 255, 0.03) 4px
      );
      pointer-events: none;
      z-index: 1;
    }

    .content-container {
      position: relative;
      z-index: 2;
      background: rgba(2, 8, 15, 0.85);
      border: 3px solid #ff00ff;
      border-radius: 12px;
      padding: 0;
      max-width: 750px;
      height: 80vh;
      max-height: 80vh;
      backdrop-filter: blur(8px);
      box-shadow:
        0 0 30px rgba(255, 0, 255, 0.5),
        inset 0 0 20px rgba(255, 0, 255, 0.1);
      display: flex;
      flex-direction: column;
    }

    .content-scroll {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 0 35px;
      scroll-behavior: smooth;
    }

    /* Scrollbar cyberpunk magenta */
    .content-scroll::-webkit-scrollbar {
      width: 10px;
    }

    .content-scroll::-webkit-scrollbar-track {
      background: rgba(255, 0, 255, 0.1);
      border-radius: 10px;
    }

    .content-scroll::-webkit-scrollbar-thumb {
      background: linear-gradient(180deg, #ff00ff, #00f0ff);
      border-radius: 10px;
      box-shadow: 0 0 10px rgba(255, 0, 255, 0.6);
    }

    .content-scroll::-webkit-scrollbar-thumb:hover {
      background: linear-gradient(180deg, #00f0ff, #ff00ff);
      box-shadow: 0 0 15px rgba(0, 240, 255, 0.8);
    }

    .page-title {
      color: #ff00ff;
      text-align: center;
      font-size: 2.3rem;
      margin: 25px 0 30px 0;
      text-shadow: 0 0 20px #ff00ff;
      letter-spacing: 4px;
    }

    .content-body {
      color: #ffffff;
    }

    .credit-section {
      margin-bottom: 30px;
      padding-bottom: 20px;
      border-bottom: 1px solid rgba(255, 0, 255, 0.3);
    }

    .credit-section:last-child {
      border-bottom: none;
      margin-bottom: 0;
    }

    .section-label {
      color: #ff00ff;
      font-size: 1.1rem;
      margin: 0 0 12px 0;
      text-shadow: 0 0 10px #ff00ff;
      letter-spacing: 2px;
      font-weight: bold;
    }

    .project-title {
      color: #00f0ff;
      font-size: 1.15rem;
      font-weight: bold;
      margin: 8px 0 6px 0;
      text-shadow: 0 0 8px #00f0ff;
    }

    .project-desc {
      color: #c0c0c0;
      font-size: 0.9rem;
      margin: 0;
      line-height: 1.6;
    }

    .info-card {
      background: rgba(255, 0, 255, 0.05);
      border: 1px solid rgba(255, 0, 255, 0.3);
      border-radius: 8px;
      padding: 18px;
      border-bottom: none !important;
      margin-bottom: 30px;
    }

    .info-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 12px 0;
      padding: 8px 0;
      border-bottom: 1px solid rgba(255, 0, 255, 0.15);
    }

    .info-row:last-child {
      border-bottom: none;
    }

    .info-label {
      color: #ff00ff;
      font-weight: bold;
      font-size: 0.95rem;
    }

    .info-value {
      color: #00f0ff;
      font-weight: 500;
      text-shadow: 0 0 5px #00f0ff;
      text-align: right;
    }

    .thanks-text {
      color: #d8d8d8;
      line-height: 1.8;
      margin: 12px 0;
      font-size: 0.95rem;
    }

    .tech-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 10px;
      margin-top: 12px;
    }

    .tech-badge {
      background: linear-gradient(135deg, rgba(255, 0, 255, 0.2), rgba(0, 240, 255, 0.1));
      border: 1px solid #ff00ff;
      border-radius: 6px;
      padding: 8px 12px;
      text-align: center;
      color: #00f0ff;
      font-size: 0.85rem;
      font-weight: bold;
      box-shadow: 0 0 8px rgba(255, 0, 255, 0.3);
      transition: all 0.3s ease;
    }

    .tech-badge:hover {
      background: linear-gradient(135deg, rgba(255, 0, 255, 0.4), rgba(0, 240, 255, 0.3));
      box-shadow: 0 0 12px rgba(0, 240, 255, 0.6);
      transform: translateY(-2px);
    }

    .back-btn {
      width: calc(100% - 70px);
      margin: 20px 35px 30px 35px;
      padding: 14px;
      background: #ff00ff;
      border: none;
      border-radius: 8px;
      color: #ffffff;
      font-weight: bold;
      cursor: pointer;
      font-size: 1rem;
      letter-spacing: 2px;
      transition: all 0.3s ease;
      box-shadow: 0 0 15px rgba(255, 0, 255, 0.5);
      flex-shrink: 0;
    }

    .back-btn:hover {
      background: #00f0ff;
      color: #040d17;
      box-shadow: 0 0 20px rgba(0, 240, 255, 0.7);
      transform: scale(1.02);
    }
  `]
})
class CreditsComponent {}

// Componente Settings (placeholder)
@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="content-page">
      <div class="content-container">
        <h1 class="page-title">CONFIGURACIÓN</h1>
        <div class="content-body">
          <p>Panel de configuración avanzada del juego.</p>
          <p>Opciones adicionales de sonido, gráficos y controles disponibles aquí.</p>
        </div>
        <button class="back-btn" routerLink="/menu">VOLVER AL MENÚ</button>
      </div>
    </div>
  `,
  styles: [`
    .content-page {
      height: 100vh;
      width: 100vw;
      background: linear-gradient(135deg, rgba(0, 15, 30, 0.9), rgba(2, 8, 15, 0.95));
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      position: relative;
      overflow: hidden;
    }

    .content-page::before {
      content: '';
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        90deg,
        transparent,
        transparent 2px,
        rgba(0, 240, 255, 0.03) 2px,
        rgba(0, 240, 255, 0.03) 4px
      );
      pointer-events: none;
      z-index: 1;
    }

    .content-container {
      position: relative;
      z-index: 2;
      background: rgba(2, 8, 15, 0.85);
      border: 3px solid #00f0ff;
      border-radius: 12px;
      padding: 40px;
      max-width: 600px;
      backdrop-filter: blur(8px);
      box-shadow:
        0 0 30px rgba(0, 240, 255, 0.5),
        inset 0 0 20px rgba(0, 240, 255, 0.1);
    }

    .page-title {
      color: #00f0ff;
      text-align: center;
      font-size: 2.5rem;
      margin: 0 0 30px;
      text-shadow: 0 0 20px #00f0ff;
      letter-spacing: 3px;
    }

    .content-body {
      color: #ffffff;
      line-height: 1.8;
      margin-bottom: 30px;
      font-size: 1rem;
    }

    .back-btn {
      width: 100%;
      padding: 12px;
      background: #00f0ff;
      border: none;
      border-radius: 8px;
      color: #040d17;
      font-weight: bold;
      cursor: pointer;
      font-size: 1rem;
      letter-spacing: 2px;
      transition: all 0.3s ease;
      box-shadow: 0 0 15px rgba(0, 240, 255, 0.5);
    }

    .back-btn:hover {
      background: #ff00ff;
      color: #ffffff;
      box-shadow: 0 0 20px rgba(255, 0, 255, 0.7);
      transform: scale(1.02);
    }
  `]
})
class SettingsPageComponent {}

@Component({
  selector: 'app-objective',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="content-page">
      <div class="content-container obj-container">
        <h1 class="page-title">OBJETIVO DEL JUEGO</h1>
        <div class="content-body obj-body">
          <p>El objetivo de este duelo es reducir los Puntos de Vida (HP) de todos los Pokémon del oponente a cero.
        Utiliza las estadísticas de Ataque y Defensa de tus Pokémon, así como sus habilidades únicas para superar al equipo rival.
        ¡Planifica tu estrategia, invoca a los mejores Pokémon de la novena generación y conviértete en el campeón del duelo!</p>
        </div>
        <div class="fixed-footer">
          <button class="back-btn" routerLink="/menu">VOLVER AL MENÚ</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .content-page {
      height: 100vh;
      width: 100vw;
      background: linear-gradient(135deg, rgba(0, 15, 30, 0.9), rgba(2, 8, 15, 0.95));
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      position: relative;
      overflow: hidden;
    }

    .content-page::before {
      content: '';
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        90deg,
        transparent,
        transparent 2px,
        rgba(0, 255, 255, 0.03) 2px,
        rgba(0, 255, 255, 0.03) 4px
      );
      pointer-events: none;
      z-index: 1;
    }

    .obj-container {
      position: relative;
      z-index: 2;
      background: rgba(2, 8, 15, 0.85);
      border-top: 3px solid #ff00ff;
      border-bottom: 3px solid #ff00ff;
      border-left: 3px solid #00ffff;
      border-right: 3px solid #00ffff;
      border-radius: 12px;
      padding: 0;
      max-width: 600px;
      backdrop-filter: blur(8px);
      box-shadow: 0 0 10px #ff00ff, 0 0 20px #00ffff;
      display: flex;
      flex-direction: column;
    }

    .page-title {
      color: #ff00ff;
      text-align: center;
      font-size: 2.2rem;
      margin: 30px 0 20px 0;
      text-shadow: 0 0 20px #ff00ff;
      letter-spacing: 3px;
      padding: 0 30px;
    }

    .obj-body {
      color: #00ffff;
      line-height: 1.8;
      font-size: 1.2rem;
      text-shadow: 0 0 5px rgba(0, 255, 255, 0.5);
      padding: 20px 40px 40px 40px;
      text-align: center;
    }

    .fixed-footer {
      padding: 20px 30px 30px 30px;
      background: rgba(2, 8, 15, 0.95);
      border-top: 1px solid rgba(255, 0, 255, 0.3);
      border-radius: 0 0 12px 12px;
    }

    .back-btn {
      width: 100%;
      padding: 16px;
      background: #ff00ff;
      border: none;
      border-radius: 8px;
      color: #ffffff;
      font-weight: bold;
      cursor: pointer;
      font-size: 1.1rem;
      letter-spacing: 2px;
      transition: all 0.3s ease;
      box-shadow: 0 0 10px #ff00ff, 0 0 20px #ff00ff;
    }

    .back-btn:hover {
      background: #00ffff;
      box-shadow: 0 0 10px #00ffff, 0 0 20px #00ffff;
      transform: scale(1.02);
      color: #040d17;
    }
  `]
})
class ObjectiveComponent {}

export const routes: Routes = [
  // Login como primera pantalla
  { path: '', component: LoginComponent },
  { path: 'login', component: LoginComponent },

  // Rutas principales
  { path: 'home', component: Home },
  { path: 'menu', component: MainMenu },
  { path: 'deck', component: DeckBuilder },
  { path: 'pve', component: GameScreenComponent },
  { path: 'catalogo', component: CatalogoComponent },
  { path: 'puntajes', component: PuntajesComponent },

  // Rutas secundarias
  { path: 'rules', component: RulesComponent },
  { path: 'credits', component: CreditsComponent },
  { path: 'settings', component: SettingsPageComponent },
  { path: 'objetivo', component: ObjectiveComponent },

  // Ruta por defecto
  { path: '**', redirectTo: '' }
];
