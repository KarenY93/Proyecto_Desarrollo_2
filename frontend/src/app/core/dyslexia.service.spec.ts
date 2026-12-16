import { TestBed } from '@angular/core/testing';
import { DyslexiaService } from './dyslexia.service';

describe('DyslexiaService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-dyslexia');
    TestBed.configureTestingModule({});
  });

  it('inicia desactivado por defecto', () => {
    const service = TestBed.inject(DyslexiaService);
    expect(service.enabled()).toBe(false);
    expect(document.documentElement.getAttribute('data-dyslexia')).toBeNull();
  });

  it('alterna el modo dislexia y persiste en localStorage', () => {
    const service = TestBed.inject(DyslexiaService);
    service.toggle();
    expect(service.enabled()).toBe(true);
    expect(document.documentElement.getAttribute('data-dyslexia')).toBe('true');
    expect(localStorage.getItem('hotel-bahia.dyslexia')).toBe('true');

    service.toggle();
    expect(service.enabled()).toBe(false);
    expect(document.documentElement.getAttribute('data-dyslexia')).toBeNull();
    expect(localStorage.getItem('hotel-bahia.dyslexia')).toBe('false');
  });

  it('restaura el estado guardado en localStorage', () => {
    localStorage.setItem('hotel-bahia.dyslexia', 'true');
    const service = TestBed.inject(DyslexiaService);
    expect(service.enabled()).toBe(true);
    expect(document.documentElement.getAttribute('data-dyslexia')).toBe('true');
  });
});
