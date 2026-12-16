import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

const STORAGE_KEY = 'hotel-bahia.dyslexia';

@Injectable({ providedIn: 'root' })
export class DyslexiaService {
  private readonly document = inject(DOCUMENT);
  readonly enabled = signal<boolean>(this.initialState());

  constructor() {
    this.apply(this.enabled());
  }

  toggle(): void {
    this.set(!this.enabled());
  }

  set(enabled: boolean): void {
    this.enabled.set(enabled);
    this.apply(enabled);
    try {
      localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {
      // Almacenamiento no disponible: la preferencia solo dura la sesión.
    }
  }

  private apply(enabled: boolean): void {
    if (enabled) {
      this.document.documentElement.setAttribute('data-dyslexia', 'true');
    } else {
      this.document.documentElement.removeAttribute('data-dyslexia');
    }
  }

  private initialState(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }
}
