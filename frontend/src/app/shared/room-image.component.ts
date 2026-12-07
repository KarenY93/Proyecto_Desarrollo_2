import { Component, computed, input, signal } from '@angular/core';

/**
 * Imagen de habitación con respaldo: si no hay foto o no carga, muestra un
 * bloque de color con el nombre, para que la interfaz nunca se vea rota.
 */
@Component({
  selector: 'app-room-image',
  template: `
    @if (showImage()) {
      <img
        [src]="src()"
        [alt]="label()"
        loading="lazy"
        (error)="failedSrc.set(src() ?? null)"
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
      padding: 1rem;
      background: linear-gradient(135deg, var(--arena), var(--verde-oceano));
      color: var(--azul-profundo);
      text-align: center;
      font: italic 700 1.3rem var(--fuente-titulos);
    }
  `,
})
export class RoomImageComponent {
  readonly src = input<string | undefined>();
  readonly label = input.required<string>();
  protected readonly failedSrc = signal<string | null>(null);
  protected readonly showImage = computed(
    () => !!this.src() && this.failedSrc() !== this.src(),
  );
}
