import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class LoginComponent {
  isRegisterMode = false;
  email = '';
  password = '';
  username = '';
  errorMessage = '';
  successMessage = '';
  isLoading = false;

  constructor(private authService: AuthService, private router: Router) {}

  toggleMode() {
    this.isRegisterMode = !this.isRegisterMode;
    this.errorMessage = '';
    this.successMessage = '';
  }

  async onSubmit() {
    this.errorMessage = '';
    this.successMessage = '';
    this.isLoading = true;

    if (!this.email || !this.password) {
      this.errorMessage = 'Por favor, llena todos los campos obligatorios.';
      this.isLoading = false;
      return;
    }

    try {
      if (this.isRegisterMode) {
        if (!this.username) throw new Error('El nombre de usuario es obligatorio.');

        await this.authService.register(this.email, this.password, this.username);
        this.successMessage = '¡Registro exitoso! Confirma tu correo.';
        this.isRegisterMode = false;
      } else {
        // MODO LOGIN
        console.log("Intentando iniciar sesión...");
        const result = await this.authService.login(this.email, this.password);

        console.log("Resultado de Supabase:", result);

        // CORRECCIÓN: Como el error dice, 'result' ya contiene 'session' directamente.
        // No existe 'data' dentro de 'result'.
        if (result && result.session) {
          console.log("Sesión iniciada correctamente, redirigiendo...");
          await this.router.navigate(['/menu']);
        } else {
          throw new Error('Credenciales incorrectas o correo no verificado.');
        }
      }
    } catch (error: any) {
      console.error("Error capturado:", error);
      this.errorMessage = error.message || 'Error al conectar con Supabase.';
    } finally {
      this.isLoading = false;
    }
  }
}
