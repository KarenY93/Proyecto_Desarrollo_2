import { Injectable, computed, signal } from '@angular/core';

export type PushPermissionState = NotificationPermission | 'unsupported';

export interface AppNotification {
  id: number;
  title: string;
  body: string;
  kind: 'info' | 'success' | 'warn';
}

const PREF_KEY = 'hb_push_enabled';

@Injectable({ providedIn: 'root' })
export class PushNotificationsService {
  private nextId = 1;
  private swRegistration: ServiceWorkerRegistration | null = null;

  readonly permission = signal<PushPermissionState>(this.detectPermission());
  readonly enabled = signal<boolean>(this.loadEnabledPref());
  readonly toasts = signal<AppNotification[]>([]);

  readonly isActive = computed(
    () => this.permission() === 'granted' && this.enabled(),
  );

  constructor() {
    void this.registerServiceWorker();
  }

  private detectPermission(): PushPermissionState {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  }

  private loadEnabledPref(): boolean {
    try {
      return localStorage.getItem(PREF_KEY) !== 'false';
    } catch {
      return true;
    }
  }

  private saveEnabledPref(value: boolean): void {
    try {
      localStorage.setItem(PREF_KEY, String(value));
    } catch {
      // Modo privado o almacenamiento no disponible
    }
  }

  private async registerServiceWorker(): Promise<void> {
    if (
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
      return;
    }
    try {
      this.swRegistration = await navigator.serviceWorker.register('sw.js');
    } catch {
      this.swRegistration = null;
    }
  }

  async toggleNotifications(): Promise<void> {
    const current = this.detectPermission();
    this.permission.set(current);

    if (current === 'unsupported') {
      this.pushToast(
        'Notificaciones no soportadas',
        'Tu navegador no admite Web Notifications. Verás las alertas aquí en pantalla.',
        'warn',
      );
      return;
    }

    if (current === 'denied') {
      this.pushToast(
        'Permiso bloqueado en el navegador',
        'Habilita las notificaciones para este sitio en la configuración del navegador.',
        'warn',
      );
      return;
    }

    if (current === 'default') {
      const result = await Notification.requestPermission();
      this.permission.set(result);
      if (result === 'granted') {
        this.enabled.set(true);
        this.saveEnabledPref(true);
        void this.notify(
          'Notificaciones activadas',
          'Recibirás avisos de reservas, check-in/check-out y alertas de inventario.',
          'success',
        );
      } else {
        this.pushToast(
          'Notificaciones no autorizadas',
          'Seguirás viendo los avisos importantes dentro de la aplicación.',
          'info',
        );
      }
      return;
    }

    // Permiso ya concedido: alternar estado o enviar confirmación
    const next = !this.enabled();
    this.enabled.set(next);
    this.saveEnabledPref(next);
    if (next) {
      void this.notify(
        'Notificaciones reactivadas',
        'Hotel Bahía te avisará sobre reservas y eventos clave.',
        'success',
      );
    } else {
      this.pushToast(
        'Notificaciones push silenciadas',
        'Puedes reactivarlas en cualquier momento desde la barra superior.',
        'info',
      );
    }
  }

  async notify(
    title: string,
    body: string,
    kind: 'info' | 'success' | 'warn' = 'info',
    tag?: string,
  ): Promise<void> {
    this.pushToast(title, body, kind);

    if (!this.isActive()) {
      return;
    }

    const options: NotificationOptions = {
      body,
      tag: tag ?? `hb-${Date.now()}`,
      icon: 'favicon.ico',
    };

    try {
      if (this.swRegistration?.showNotification) {
        await this.swRegistration.showNotification(title, options);
      } else if (typeof Notification !== 'undefined') {
        new Notification(title, options);
      }
    } catch {
      // El toast en pantalla ya informó al usuario
    }
  }

  dismissToast(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private pushToast(
    title: string,
    body: string,
    kind: 'info' | 'success' | 'warn',
  ): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list.slice(-3), { id, title, body, kind }]);
    setTimeout(() => this.dismissToast(id), 6000);
  }
}
