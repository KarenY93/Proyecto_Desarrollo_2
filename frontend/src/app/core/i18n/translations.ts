export type Lang = 'es' | 'en';

export const TRANSLATIONS = {
  es: {
    // Navegación y roles
    'nav.home': 'Inicio',
    'nav.catalog': 'Catálogo',
    'nav.offers': 'Ofertas',
    'nav.myReservations': 'Mis Reservas',
    'nav.reservations': 'Reservas',
    'nav.availability': 'Disponibilidad',
    'nav.booking': 'Nueva reserva',
    'nav.reception': 'Recepción',
    'nav.rooms': 'Habitaciones',
    'nav.inventory': 'Inventario',
    'nav.reports': 'Reportes',
    'nav.users': 'Usuarios',
    'nav.login': 'Iniciar sesión',
    'nav.logout': 'Salir',
    'nav.openMenu': 'Abrir menú',
    'nav.switchToLight': 'Cambiar a tema claro',
    'nav.switchToDark': 'Cambiar a tema oscuro',
    'nav.enableDyslexiaFont': 'Activar letra para dislexia',
    'nav.disableDyslexiaFont': 'Desactivar letra para dislexia',
    'nav.switchLang': 'Cambiar idioma a inglés',
    'role.HUESPED': 'Huésped',
    'role.RECEPCIONISTA': 'Recepcionista',
    'role.ADMINISTRADOR': 'Administrador',

    // Inicio
    'home.title': 'Bienvenidos a Hotel Bahía',
    'home.subtitle': 'Tu descanso comienza aquí',
    'home.p1':
      'Frente al mar, Hotel Bahía ofrece habitaciones cómodas, atención cercana y todo lo necesario para una estadía tranquila, ya sea por trabajo o en familia.',
    'home.p2':
      'Consulta nuestras habitaciones, revisa la disponibilidad para tus fechas y reserva en pocos pasos.',
    'home.featured': 'Habitaciones destacadas',

    // Login
    'login.title': 'Bienvenido',
    'login.usernameLabel': 'Usuario o correo',
    'login.usernamePlaceholder': 'usuario o correo@ejemplo.com',
    'login.passwordLabel': 'Contraseña',
    'login.submit': 'Iniciar sesión',
    'login.loading': 'Ingresando…',
    'login.register': 'Crear cuenta',
    'login.recover': 'Recuperar contraseña',
    'login.heroText': 'Tu descanso comienza aquí.',

    // Footer
    'footer.brandDesc':
      'Descanso frente al mar con habitaciones confortables, atención cercana y reservas en línea con confirmación inmediata.',
    'footer.hours': 'Check-in: 15:00 · Check-out: 12:00',
    'footer.quickLinks': 'Enlaces rápidos',
    'footer.catalogLink': 'Catálogo de habitaciones',
    'footer.offersLink': 'Ofertas y paquetes',
    'footer.servicesTitle': 'Servicios y políticas',
    'footer.policyCancel': 'Cancelación sin cargo hasta 48 h antes',
    'footer.policyMinibar': 'Dotación diaria y servicio de minibar',
    'footer.policyPdf': 'Facturación de estadía en PDF',
    'footer.policy24h': 'Recepción disponible 24 horas',
    'footer.contactTitle': 'Contacto',
    'footer.rights': 'Todos los derechos reservados',
  },
  en: {
    // Navigation & roles
    'nav.home': 'Home',
    'nav.catalog': 'Catalog',
    'nav.offers': 'Offers',
    'nav.myReservations': 'My Bookings',
    'nav.reservations': 'Bookings',
    'nav.availability': 'Availability',
    'nav.booking': 'New Booking',
    'nav.reception': 'Front Desk',
    'nav.rooms': 'Rooms',
    'nav.inventory': 'Inventory',
    'nav.reports': 'Reports',
    'nav.users': 'Users',
    'nav.login': 'Sign in',
    'nav.logout': 'Sign out',
    'nav.openMenu': 'Open menu',
    'nav.switchToLight': 'Switch to light theme',
    'nav.switchToDark': 'Switch to dark theme',
    'nav.enableDyslexiaFont': 'Enable dyslexia-friendly font',
    'nav.disableDyslexiaFont': 'Disable dyslexia-friendly font',
    'nav.switchLang': 'Switch language to Spanish',
    'role.HUESPED': 'Guest',
    'role.RECEPCIONISTA': 'Receptionist',
    'role.ADMINISTRADOR': 'Administrator',

    // Home
    'home.title': 'Welcome to Hotel Bahía',
    'home.subtitle': 'Your getaway starts here',
    'home.p1':
      'Right by the ocean, Hotel Bahía offers comfortable rooms, warm hospitality, and everything you need for a peaceful stay, whether for business or family.',
    'home.p2':
      'Explore our rooms, check availability for your dates, and book in just a few steps.',
    'home.featured': 'Featured rooms',

    // Login
    'login.title': 'Welcome back',
    'login.usernameLabel': 'Username or email',
    'login.usernamePlaceholder': 'username or email@example.com',
    'login.passwordLabel': 'Password',
    'login.submit': 'Sign in',
    'login.loading': 'Signing in…',
    'login.register': 'Create account',
    'login.recover': 'Forgot password?',
    'login.heroText': 'Your getaway starts here.',

    // Footer
    'footer.brandDesc':
      'Oceanfront relaxation with comfortable rooms, warm service, and instant online booking confirmation.',
    'footer.hours': 'Check-in: 3:00 PM · Check-out: 12:00 PM',
    'footer.quickLinks': 'Quick links',
    'footer.catalogLink': 'Room catalog',
    'footer.offersLink': 'Deals & packages',
    'footer.servicesTitle': 'Services & policies',
    'footer.policyCancel': 'Free cancellation up to 48 hours before check-in',
    'footer.policyMinibar': 'Daily housekeeping & minibar service',
    'footer.policyPdf': 'PDF stay billing at front desk',
    'footer.policy24h': '24/7 front desk assistance',
    'footer.contactTitle': 'Contact',
    'footer.rights': 'All rights reserved',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.es;
