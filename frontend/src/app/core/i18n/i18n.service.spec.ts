import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';

describe('I18nService', () => {
  beforeEach(() => {
    localStorage.removeItem('hotel-bahia.lang');
    TestBed.configureTestingModule({});
  });

  it('switches between Spanish and English and updates document lang', () => {
    const service = TestBed.inject(I18nService);
    service.setLang('es');
    TestBed.flushEffects();
    expect(service.t('home.title')).toBe('Bienvenidos a Hotel Bahía');
    expect(document.documentElement.lang).toBe('es');

    service.toggle();
    TestBed.flushEffects();
    expect(service.lang()).toBe('en');
    expect(service.t('home.title')).toBe('Welcome to Hotel Bahía');
    expect(document.documentElement.lang).toBe('en');
  });

  it('formats COP currency according to active locale', () => {
    const service = TestBed.inject(I18nService);
    service.setLang('es');
    expect(service.formatCurrency(180000)).toContain('180');
    service.setLang('en');
    expect(service.formatCurrency(180000)).toContain('180');
  });
});
