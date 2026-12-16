import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { I18nService } from '../core/i18n/i18n.service';
import { TranslatePipe } from '../core/i18n/t.pipe';
import type { TranslationKey } from '../core/i18n/translations';
import { navFor } from '../core/nav.config';
import { PushNotificationsService } from '../core/notifications/push-notifications.service';
import { DyslexiaService } from '../core/dyslexia.service';
import { ThemeService } from '../core/theme.service';

const PATH_TO_KEY: Record<string, TranslationKey> = {
  '/': 'nav.home',
  '/catalog': 'nav.catalog',
  '/offers': 'nav.offers',
  '/my-reservations': 'nav.myReservations',
  '/reservations': 'nav.reservations',
  '/availability': 'nav.availability',
  '/booking': 'nav.booking',
  '/reception': 'nav.reception',
  '/rooms': 'nav.rooms',
  '/inventory': 'nav.inventory',
  '/reports': 'nav.reports',
  '/users': 'nav.users',
};

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
})
export class NavbarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly themeService = inject(ThemeService);
  readonly dyslexiaService = inject(DyslexiaService);
  readonly pushService = inject(PushNotificationsService);
  readonly i18n = inject(I18nService);

  readonly session = this.auth.session;
  readonly items = computed(() => {
    this.i18n.lang();
    return navFor(this.auth.role()).map((item) => {
      const key = PATH_TO_KEY[item.path];
      return {
        ...item,
        label: key ? this.i18n.t(key) : item.label,
      };
    });
  });
  readonly roleLabel = computed(() => {
    const role = this.auth.role();
    return role ? this.i18n.t(`role.${role}` as TranslationKey) : '';
  });
  readonly menuOpen = signal(false);

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  logout(): void {
    this.auth.logout();
    this.closeMenu();
    void this.router.navigateByUrl('/');
  }
}
