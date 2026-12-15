import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { SeoService } from './seo.service';

describe('SeoService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });
  });

  it('updates document title and meta description for known public routes', () => {
    const seo = TestBed.inject(SeoService);
    const title = TestBed.inject(Title);
    const meta = TestBed.inject(Meta);

    seo.applyForUrl('/catalog?guests=2');
    expect(title.getTitle()).toContain('Catálogo de habitaciones');
    expect(meta.getTag('name="description"')?.content).toContain('Suite Bahía');
    expect(meta.getTag('property="og:title"')?.content).toContain('Catálogo');
  });
});
