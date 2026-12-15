import { Component, inject } from '@angular/core';
import { PushNotificationsService } from '../core/notifications/push-notifications.service';

@Component({
  selector: 'app-notification-toasts',
  template: `
    @if (push.toasts().length > 0) {
      <section
        class="toast-stack"
        aria-live="polite"
        aria-label="Notificaciones recientes"
      >
        @for (toast of push.toasts(); track toast.id) {
          <article class="toast" [class]="'toast toast-' + toast.kind" role="status">
            <div class="toast-content">
              <strong class="toast-title">{{ toast.title }}</strong>
              <p class="toast-body">{{ toast.body }}</p>
            </div>
            <button
              type="button"
              class="toast-close"
              (click)="push.dismissToast(toast.id)"
              aria-label="Cerrar notificación"
            >
              ×
            </button>
          </article>
        }
      </section>
    }
  `,
  styles: [
    `
      .toast-stack {
        position: fixed;
        right: 1rem;
        bottom: 1rem;
        z-index: 1200;
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
        max-width: min(360px, calc(100vw - 2rem));
      }

      .toast {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.85rem 1rem;
        border-radius: var(--radius-md, 10px);
        background: var(--surface);
        color: var(--text);
        border: 1px solid var(--border);
        border-left: 4px solid var(--accent);
        box-shadow: var(--shadow-md, 0 8px 24px rgba(0, 0, 0, 0.16));
      }

      .toast-success {
        border-left-color: #2e7d32;
      }

      .toast-warn {
        border-left-color: #c49a65;
      }

      .toast-content {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
      }

      .toast-title {
        font-size: 0.9rem;
        line-height: 1.25;
      }

      .toast-body {
        margin: 0;
        font-size: 0.82rem;
        color: var(--text-muted);
        line-height: 1.35;
      }

      .toast-close {
        background: transparent;
        border: 0;
        color: var(--text-muted);
        font-size: 1.2rem;
        line-height: 1;
        cursor: pointer;
        padding: 0 0.2rem;
      }

      .toast-close:hover {
        color: var(--text);
      }
    `,
  ],
})
export class NotificationToastsComponent {
  readonly push = inject(PushNotificationsService);
}
