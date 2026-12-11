export type OfferCategory = 'TEMPORADA' | 'PAQUETE' | 'LARGA_ESTADIA';

export const OFFER_CATEGORY_LABELS: Record<OfferCategory, string> = {
  TEMPORADA: 'Temporada',
  PAQUETE: 'Paquetes',
  LARGA_ESTADIA: 'Larga estadía',
};

export interface HotelOffer {
  id: string;
  title: string;
  subtitle: string;
  category: OfferCategory;
  badge: string;
  discountPercent: number;
  promoCode: string;
  validUntil: string;
  roomTypeId: string;
  fallbackRoomTypeName: string;
  fallbackBaseRate: number;
  minNights: number;
  perks: string[];
}

export const HOTEL_OFFERS: readonly HotelOffer[] = [
  {
    id: 'offer-escapada-bahia',
    title: 'Escapada frente al mar',
    subtitle: 'Desconéctate en nuestra Suite Bahía con beneficios exclusivos de bienvenida.',
    category: 'PAQUETE',
    badge: '15% OFF',
    discountPercent: 15,
    promoCode: 'BAHIA15',
    validUntil: 'Válida hasta el 30 de junio',
    roomTypeId: 'type-suite-bahia',
    fallbackRoomTypeName: 'Suite Bahía',
    fallbackBaseRate: 420000,
    minNights: 2,
    perks: [
      'Desayuno buffet para dos personas',
      'Botella de bienvenida en el minibar',
      'Cancelación sin cargo hasta 48 h antes',
    ],
  },
  {
    id: 'offer-fin-de-semana',
    title: 'Fin de semana en familia',
    subtitle: 'Comodidad y espacio adicional en Doble Superior para compartir junto a la piscina.',
    category: 'PAQUETE',
    badge: '10% OFF',
    discountPercent: 10,
    promoCode: 'FAMILIA10',
    validUntil: 'Aplica de viernes a domingo',
    roomTypeId: 'type-doble-superior',
    fallbackRoomTypeName: 'Doble Superior',
    fallbackBaseRate: 280000,
    minNights: 2,
    perks: [
      'Acceso extendido a piscina y zonas húmedas',
      'Late check-out sujeto a disponibilidad',
      'Cancelación sin cargo hasta 48 h antes',
    ],
  },
  {
    id: 'offer-estadia-prolongada',
    title: 'Estadía prolongada 3+ noches',
    subtitle: 'Ideal para trabajo remoto o descanso sin afanes en habitación Estándar.',
    category: 'LARGA_ESTADIA',
    badge: '20% OFF',
    discountPercent: 20,
    promoCode: 'QUEDATE20',
    validUntil: 'Disponible todo el año en temporada baja',
    roomTypeId: 'type-estandar',
    fallbackRoomTypeName: 'Estándar',
    fallbackBaseRate: 180000,
    minNights: 3,
    perks: [
      'Wi-Fi de alta velocidad incluido',
      'Reposición diaria de dotación y café',
      'Cancelación sin cargo hasta 48 h antes',
    ],
  },
  {
    id: 'offer-reserva-anticipada',
    title: 'Reserva anticipada de temporada',
    subtitle: 'Asegura tu tarifa preferencial reservando con al menos 15 días de anticipación.',
    category: 'TEMPORADA',
    badge: '12% OFF',
    discountPercent: 12,
    promoCode: 'ANTICIPA12',
    validUntil: 'Para estadías reservadas con 15 días de antelación',
    roomTypeId: 'type-doble-superior',
    fallbackRoomTypeName: 'Doble Superior',
    fallbackBaseRate: 280000,
    minNights: 1,
    perks: [
      'Tarifa congelada sin sorpresas',
      'Prioridad en elección de piso alto',
      'Cancelación sin cargo hasta 48 h antes',
    ],
  },
];

export function discountedRate(baseRate: number, discountPercent: number): number {
  return Math.round(baseRate * (1 - discountPercent / 100));
}
