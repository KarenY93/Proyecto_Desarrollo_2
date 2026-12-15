import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-register-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './register-page.component.html',
  styleUrl: './login-page.component.css',
})
export class RegisterPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18nService);

  fullName = '';
  username = '';
  email = '';
  password = '';
  confirmPassword = '';
  inviteCode = '';

  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');

  submit(): void {
    if (this.loading()) {
      return;
    }
    if (!this.fullName.trim() || !this.username.trim() || !this.email.trim()) {
      this.error.set('Completa nombre, usuario y correo electrónico.');
      return;
    }
    if (this.password.length < 6) {
      this.error.set('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }

    this.error.set('');
    this.loading.set(true);

    this.auth
      .register({
        fullName: this.fullName.trim(),
        username: this.username.trim(),
        email: this.email.trim(),
        password: this.password,
        ...(this.inviteCode.trim()
          ? { inviteCode: this.inviteCode.trim().toUpperCase() }
          : {}),
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          void this.router.navigateByUrl('/');
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.error.set(this.extractError(err));
        },
      });
  }

  private extractError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const msg = (err.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(msg) && msg.length > 0) {
        return msg.join(' ');
      }
      if (typeof msg === 'string' && msg.trim()) {
        return msg;
      }
    }
    return 'No se pudo completar el registro. Intenta de nuevo.';
  }
}
