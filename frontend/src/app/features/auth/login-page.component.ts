import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService, MOCK_AUTH } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../core/i18n/t.pipe';

@Component({
  selector: 'app-login-page',
  imports: [FormsModule, RouterLink, TranslatePipe],
  templateUrl: './login-page.component.html',
  styleUrl: './login-page.component.css',
})
export class LoginPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  username = '';
  password = '';
  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly demoMode = inject(MOCK_AUTH);

  submit(): void {
    if (this.loading()) {
      return;
    }
    this.error.set('');
    this.loading.set(true);
    this.auth.login(this.username, this.password).subscribe({
      next: () => {
        this.loading.set(false);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        // Solo rutas internas, para evitar redirecciones a otros sitios.
        const safe = returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//');
        void this.router.navigateByUrl(safe ? returnUrl : '/');
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(this.messageFor(err));
      },
    });
  }

  private messageFor(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      return err.status === 401 || err.status === 400
        ? 'Usuario o contraseña incorrectos.'
        : 'No se pudo conectar con el servidor. Intenta de nuevo.';
    }
    return err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
  }
}
