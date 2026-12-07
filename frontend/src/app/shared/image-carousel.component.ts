import { Component, computed, effect, input, signal } from '@angular/core';
import { RoomImageComponent } from './room-image.component';

export interface Slide {
  src?: string;
  label: string;
}

@Component({
  selector: 'app-image-carousel',
  imports: [RoomImageComponent],
  templateUrl: './image-carousel.component.html',
  styleUrl: './image-carousel.component.css',
})
export class ImageCarouselComponent {
  readonly slides = input.required<Slide[]>();
  protected readonly index = signal(0);
  protected readonly current = computed(
    () => this.slides()[this.index()] ?? { label: '' },
  );

  constructor() {
    // Al cambiar de habitación, el carrusel vuelve a la primera imagen.
    effect(() => {
      this.slides();
      this.index.set(0);
    });
  }

  protected move(step: number): void {
    const total = this.slides().length;
    if (total > 1) {
      this.index.update((i) => (i + step + total) % total);
    }
  }
}
