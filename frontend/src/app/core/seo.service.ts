import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

interface RouteSeoMeta {
  title: string;
  description: string;
}

const ROUTE_META: Record<string, RouteSeoMeta> = {
  '/': {
    title: 'Hotel Bahía · Reservas frente al mar',
    description:
      'Descubre Hotel Bahía: habitaciones confortables frente al mar, disponibilidad en tiempo real y reservas en línea.',
  },
  '/catalog': {
    title: 'Catálogo de habitaciones · Hotel Bahía',
    description:
      'Explora habitaciones Estándar, Doble Superior y Suite Bahía con filtros por fechas, huéspedes y tarifa.',
  },
  '/offers': {
    title: 'Ofertas y paquetes · Hotel Bahía',
    description:
      'Aprovecha promociones de temporada, escapadas frente al mar y tarifas de larga estadía en Hotel Bahía.',
  },
  '/login': {
    title: 'Iniciar sesión · Hotel Bahía',
    description: 'Accede a tu cuenta de Hotel Bahía para gestionar reservas y servicios.',
  },
  '/register': {
    title: 'Crear cuenta · Hotel Bahía',
    description: 'Regístrate en Hotel Bahía para reservar más rápido y consultar tus estadías.',
  },
};

/** Actualiza dinámicamente metadatos SEO (description y Open Graph) al cambiar de ruta. */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly router = inject(Router);
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);

  init(): void {
    this.applyForUrl(this.router.url);
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.applyForUrl(e.urlAfterRedirects));
  }

  applyForUrl(url: string): void {
    const path = url.split('?')[0] || '/';
    const info = ROUTE_META[path];
    if (!info) {
      return;
    }
    this.title.setTitle(info.title);
    this.meta.updateTag({ name: 'description', content: info.description });
    this.meta.updateTag({ property: 'og:title', content: info.title });
    this.meta.updateTag({ property: 'og:description', content: info.description });
  }
}
