import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ImageCarouselComponent, Slide } from './image-carousel.component';
import { RoomImageComponent } from './room-image.component';

@Component({
  imports: [ImageCarouselComponent],
  template: `<app-image-carousel [slides]="slides" />`,
})
class HostComponent {
  slides: Slide[] = [
    { src: '/a.jpg', label: 'Uno' },
    { src: '/b.jpg', label: 'Dos' },
    { src: '/c.jpg', label: 'Tres' },
  ];
}

describe('RoomImageComponent', () => {
  it('muestra la imagen y, si falla, el bloque de respaldo con el nombre', () => {
    const fixture = TestBed.createComponent(RoomImageComponent);
    fixture.componentRef.setInput('src', '/images/x.jpg');
    fixture.componentRef.setInput('label', 'Suite Bahía');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const img = el.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('alt')).toBe('Suite Bahía');
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.placeholder')?.textContent).toContain('Suite Bahía');
  });

  it('sin src muestra el respaldo directamente', () => {
    const fixture = TestBed.createComponent(RoomImageComponent);
    fixture.componentRef.setInput('label', 'Estándar');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.placeholder')).not.toBeNull();
  });
});

describe('ImageCarouselComponent', () => {
  function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    return fixture;
  }
  const alt = (f: ReturnType<typeof setup>) =>
    (f.nativeElement as HTMLElement).querySelector('img')?.getAttribute('alt');

  it('avanza, retrocede y da la vuelta', () => {
    const f = setup();
    const el = f.nativeElement as HTMLElement;
    const click = (sel: string) => {
      (el.querySelector(sel) as HTMLButtonElement).click();
      f.detectChanges();
    };
    expect(alt(f)).toBe('Uno');
    click('.next');
    expect(alt(f)).toBe('Dos');
    click('.prev');
    click('.prev');
    expect(alt(f)).toBe('Tres');
  });

  it('los puntos llevan a una imagen y se puede usar el teclado', () => {
    const f = setup();
    const el = f.nativeElement as HTMLElement;
    (el.querySelectorAll('.dot')[2] as HTMLButtonElement).click();
    f.detectChanges();
    expect(alt(f)).toBe('Tres');
    el.querySelector('.carousel')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    f.detectChanges();
    expect(alt(f)).toBe('Uno');
  });

  it('con una sola imagen no muestra controles', () => {
    const f = setup();
    f.componentInstance.slides = [{ label: 'Única' }];
    f.changeDetectorRef.markForCheck();
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.nav')).toBeNull();
  });
});
