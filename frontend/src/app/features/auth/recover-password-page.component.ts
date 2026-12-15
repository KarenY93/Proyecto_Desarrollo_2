import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-recover-password-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './recover-password-page.component.html',
  styleUrl: './login-page.component.css',
})
export class RecoverPasswordPageComponent {
  private readonly auth = inject(AuthService);
  protected readonly i18n = inject(I18nService);

  identifier = '';
  code = '';
  newPassword = '';
  confirmPassword = '';

  readonly step = signal<'REQUEST' | 'RESET' | 'DONE'>('REQUEST');
  readonly loading = signal(false);
  readonly error = signal('');
  readonly info = signal('');
  readonly demoCode = signal('');

  requestCode(): void {
    if (this.loading()) {
      return;
    }
    if (!this.identifier.trim()) {
      this.error.set('Ingresa tu usuario o correo electrónico.');
      return;
    }
    this.error.set('');
    this.loading.set(true);

    this.auth.forgotPassword(this.identifier).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.info.set(res.message);
        this.demoCode.set(res.demoResetCode ?? '');
        this.step.set('RESET');
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(this.extractError(err));
      },
    });
  }

  submitReset(): void {
    if (this.loading()) {
      return;
    }
    if (!this.code.trim()) {
      this.error.set('Ingresa el código de 6 dígitos.');
      return;
    }
    if (this.newPassword.length < 6) {
      this.error.set('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }

    this.error.set('');
    this.loading.set(true);

    this.auth
      .resetPassword(this.identifier, this.code, this.newPassword)
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.info.set(res.message);
          this.demoCode.set('');
          this.step.set('DONE');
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
    return 'No se pudo completar la operación. Intenta de nuevo.';
  }
}
