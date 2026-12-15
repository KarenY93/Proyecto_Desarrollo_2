import { Injectable, effect, signal } from '@angular/core';
import { Lang, TRANSLATIONS, TranslationKey } from './translations';

const STORAGE_KEY = 'hotel-bahia.lang';

/**
 * Servicio de localización e internacionalización (ES / EN).
 * Persiste la preferencia en localStorage y sincroniza <html lang="...">.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<Lang>(this.detectInitialLang());

  constructor() {
    effect(() => {
      const current = this.lang();
      document.documentElement.lang = current;
      try {
        localStorage.setItem(STORAGE_KEY, current);
      } catch {
        // Sin almacenamiento persistente se mantiene en memoria.
      }
    });
  }

  t(key: TranslationKey): string {
    return TRANSLATIONS[this.lang()][key] ?? key;
  }

  /** Traduce inline una cadena en español/inglés reaccionando a la señal lang(). */
  tx(es: string, en: string): string {
    return this.lang() === 'en' ? en : es;
  }

  setLang(next: Lang): void {
    this.lang.set(next);
  }

  toggle(): void {
    this.lang.update((current) => (current === 'es' ? 'en' : 'es'));
  }

  formatCurrency(amountCop: number): string {
    const locale = this.lang() === 'en' ? 'en-US' : 'es-CO';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(amountCop);
  }

  private detectInitialLang(): Lang {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'es' || saved === 'en') {
        return saved;
      }
    } catch {
      // Ignorar si localStorage no está disponible.
    }
    const browserLang =
      typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'es';
    return browserLang.startsWith('en') ? 'en' : 'es';
  }
}
