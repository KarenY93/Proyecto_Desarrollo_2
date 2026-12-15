import { TestBed } from '@angular/core/testing';
import { PushNotificationsService } from './push-notifications.service';

describe('PushNotificationsService', () => {
  let service: PushNotificationsService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(PushNotificationsService);
  });

  it('se instancia correctamente y agrega toasts al notificar', async () => {
    await service.notify('Reserva confirmada', 'Código HB-001', 'success');
    const toasts = service.toasts();
    expect(toasts.length).toBe(1);
    expect(toasts[0].title).toBe('Reserva confirmada');
    expect(toasts[0].kind).toBe('success');
  });

  it('permite descartar un toast por id', async () => {
    await service.notify('Alerta', 'Stock bajo en minibar', 'warn');
    const id = service.toasts()[0].id;
    service.dismissToast(id);
    expect(service.toasts().length).toBe(0);
  });
});
