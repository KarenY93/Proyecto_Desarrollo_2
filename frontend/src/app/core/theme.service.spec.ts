import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('alterna el tema, lo aplica al documento y lo recuerda', () => {
    const service = TestBed.inject(ThemeService);
    service.set('light');
    service.toggle();
    expect(service.theme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('hotel-bahia.theme')).toBe('dark');
    service.toggle();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('arranca con el tema guardado', () => {
    localStorage.setItem('hotel-bahia.theme', 'dark');
    expect(TestBed.inject(ThemeService).theme()).toBe('dark');
  });
});
