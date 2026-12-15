import { Injectable, effect, signal } from '@angular/core';
import { Lang, TRANSLATIONS, TranslationKey } from './translations';

const STORAGE_KEY = 'hotel-bahia.lang';

/** Traducciones ES -> EN para textos dinámicos provenientes de la API o catálogos. */
const DYNAMIC_EN: Record<string, string> = {
  // Descripciones de tipos de habitación
  'Habitación cómoda con vista a los jardines del hotel.':
    'Comfortable room overlooking the hotel gardens.',
  'Amplia habitación ideal para familias o viajes de trabajo.':
    'Spacious room ideal for families or business trips.',
  'Suite panorámica con vista al mar y sala privada.':
    'Panoramic suite with ocean view and private living room.',

  // Amenidades
  'Wi-Fi': 'Wi-Fi',
  'Aire acondicionado': 'Air conditioning',
  'TV': 'TV',
  'TV 50"': '50" TV',
  'Smart TV 65"': '65" Smart TV',
  'Baño privado': 'Private bathroom',
  'Minibar': 'Minibar',
  'Balcón': 'Balcony',
  'Jacuzzi': 'Jacuzzi',
  'Vista al mar': 'Ocean view',
  'Escritorio': 'Work desk',
  'Caja fuerte': 'Safe box',
  'Sala privada': 'Private lounge',
  'Desayuno incluido': 'Breakfast included',

  // Artículos de dotación y categorías
  'Toalla de baño': 'Bath towel',
  'Toalla de mano': 'Hand towel',
  'Kit de aseo': 'Toiletries kit',
  'Agua 600 ml': 'Water 600 ml',
  'Gaseosa': 'Soda',
  'Snack': 'Snack',
  'Cerveza': 'Beer',
  'Toallas': 'Towels',
  'Kits de aseo': 'Toiletries',
  'Amenidades': 'Amenities',

  // Estados operativos y de reserva
  'Pendiente': 'Pending',
  'Confirmada': 'Confirmed',
  'En curso': 'In progress',
  'Finalizada': 'Completed',
  'Cancelada': 'Cancelled',
  'Disponible': 'Available',
  'Ocupada': 'Occupied',
  'En limpieza': 'Cleaning',
  'En mantenimiento': 'Maintenance',

  // Roles
  'Huésped': 'Guest',
  'Recepcionista': 'Receptionist',
  'Administrador': 'Administrator',

  // Ofertas y promociones
  'Temporada': 'Seasonal',
  'Paquetes': 'Packages',
  'Larga estadía': 'Extended stay',
  'Escapada frente al mar': 'Oceanfront getaway',
  'Desconéctate en nuestra Suite Bahía con beneficios exclusivos de bienvenida.':
    'Unwind in our Suite Bahía with exclusive welcome perks.',
  'Válida hasta el 30 de junio': 'Valid through June 30',
  'Desayuno buffet para dos personas': 'Buffet breakfast for two',
  'Botella de bienvenida en el minibar': 'Complimentary welcome bottle in minibar',
  'Cancelación sin cargo hasta 48 h antes': 'Free cancellation up to 48 h before check-in',
  'Fin de semana en familia': 'Family weekend getaway',
  'Comodidad y espacio adicional en Doble Superior para compartir junto a la piscina.':
    'Extra comfort and space in Doble Superior to enjoy by the pool.',
  'Aplica de viernes a domingo': 'Valid Friday through Sunday',
  'Acceso extendido a piscina y zonas húmedas': 'Extended access to pool and spa areas',
  'Late check-out sujeto a disponibilidad': 'Late check-out subject to availability',
  'Estadía prolongada 3+ noches': 'Extended stay 3+ nights',
  'Ideal para trabajo remoto o descanso sin afanes en habitación Estándar.':
    'Ideal for remote work or unhurried rest in an Estándar room.',
  'Disponible todo el año en temporada baja': 'Available year-round during low season',
  'Wi-Fi de alta velocidad incluido': 'High-speed Wi-Fi included',
  'Reposición diaria de dotación y café': 'Daily housekeeping and coffee restock',
  'Reserva anticipada de temporada': 'Early-bird seasonal booking',
  'Asegura tu tarifa preferencial reservando con al menos 15 días de anticipación.':
    'Lock in your preferential rate by booking at least 15 days in advance.',
  'Para estadías reservadas con 15 días de antelación': 'For stays booked 15 days in advance',
  'Tarifa congelada sin sorpresas': 'Locked-in rate with no surprises',
  'Prioridad en elección de piso alto': 'Priority high-floor room assignment',
};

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

  /** Traduce textos dinámicos de la API (descripciones, amenidades, estados, ofertas). */
  translateText(text: string): string {
    if (this.lang() !== 'en') {
      return text;
    }
    return DYNAMIC_EN[text] ?? text;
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
