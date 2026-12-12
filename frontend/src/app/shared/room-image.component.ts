import { Component, computed, input, signal } from '@angular/core';

/**
 * Imagen de habitación con respaldo: normaliza rutas locales a relativas
 * (compatibles con base-href de GitHub Pages) y resuelve los assets locales .webp.
 */
@Component({
  selector: 'app-room-image',
  template: `
    @if (showImage()) {
      <img
        [src]="resolvedSrc()"
        [alt]="label()"
        loading="lazy"
        (error)="failedSrc.set(resolvedSrc() ?? null)"
      />
    } @else {
      <div class="placeholder" role="img" [attr.aria-label]="label()">
        <span>{{ label() }}</span>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }
    img,
    .placeholder {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.25rem;
      background: var(--placeholder-bg);
      color: var(--placeholder-text);
      text-align: center;
      font: italic 700 1.3rem var(--fuente-titulos);
      letter-spacing: 0.01em;
    }
  `,
})
export class RoomImageComponent {
  readonly src = input<string | undefined>();
  readonly label = input.required<string>();
  protected readonly failedSrc = signal<string | null>(null);

  protected readonly resolvedSrc = computed(() => {
    const raw = this.src()?.trim();
    if (!raw) {
      return undefined;
    }
    if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:')) {
      return raw;
    }
    const relative = raw.replace(/^\/+/, '');
    if (relative.startsWith('images/rooms/')) {
      return relative.replace(/\.(jpe?g|png)$/i, '.webp');
    }
    return relative;
  });

  protected readonly showImage = computed(
    () => !!this.resolvedSrc() && this.failedSrc() !== this.resolvedSrc(),
  );
}
