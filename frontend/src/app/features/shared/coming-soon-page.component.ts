import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

/** Marcador de una sección aún no construida; cada PR lo reemplaza por su pantalla. */
@Component({
  selector: 'app-coming-soon-page',
  imports: [RouterLink],
  template: `
    <section class="soon card">
      <h1>{{ title }}</h1>
      @if (rf) {
        <p class="rf">{{ rf }}</p>
      }
      <p>Esta sección estará disponible próximamente.</p>
      <a routerLink="/" class="btn">Volver al inicio</a>
    </section>
  `,
  styles: `
    .soon {
      max-width: 32rem;
      margin: 3rem auto;
      text-align: center;
    }
    .rf {
      margin: 0;
      font-weight: 700;
      color: var(--accent);
    }
  `,
})
export class ComingSoonPageComponent {
  private readonly data = inject(ActivatedRoute).snapshot.data;
  readonly title = (this.data['title'] as string | undefined) ?? 'Sección';
  readonly rf = this.data['rf'] as string | undefined;
}
