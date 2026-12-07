import { DEFAULT_APP_CONFIG, loadAppConfig } from './app-config';

const respond = (body: unknown, ok = true) =>
  (() => Promise.resolve({ ok, json: () => Promise.resolve(body) })) as unknown as typeof fetch;

describe('loadAppConfig', () => {
  it('lee config.json y quita la barra final de la URL', async () => {
    const cfg = await loadAppConfig(
      respond({ apiUrl: 'https://api.test/', version: '1.2.3', commit: 'abc1234' }),
    );
    expect(cfg).toEqual({ apiUrl: 'https://api.test', version: '1.2.3', commit: 'abc1234' });
  });

  it('completa los campos que falten con los valores por defecto', async () => {
    const cfg = await loadAppConfig(respond({ version: '2.0.0' }));
    expect(cfg.apiUrl).toBe(DEFAULT_APP_CONFIG.apiUrl);
    expect(cfg.version).toBe('2.0.0');
  });

  it('usa los valores por defecto si la respuesta no es válida o falla', async () => {
    expect(await loadAppConfig(respond({}, false))).toEqual(DEFAULT_APP_CONFIG);
    const failing = (() => Promise.reject(new Error('red'))) as unknown as typeof fetch;
    expect(await loadAppConfig(failing)).toEqual(DEFAULT_APP_CONFIG);
  });
});
