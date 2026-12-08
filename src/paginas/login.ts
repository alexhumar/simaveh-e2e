import type { Locator, Page } from '@playwright/test';

/** Pantalla /login. */
export class PaginaLogin {
  readonly usuario: Locator;
  readonly password: Locator;
  readonly ingresar: Locator;
  readonly error: Locator;

  constructor(readonly page: Page) {
    this.usuario = page.getByRole('textbox', { name: 'Usuario' });
    this.password = page.getByLabel('Contraseña', { exact: true });
    this.ingresar = page.getByRole('button', { name: 'Ingresar' });
    this.error = page.getByRole('alert').filter({ hasText: 'No se pudo iniciar sesión' });
  }

  async ir(volver?: string) {
    await this.page.goto(volver ? `/login?volver=${encodeURIComponent(volver)}` : '/login');
  }

  async iniciarSesion(usuario: string, password: string) {
    await this.usuario.fill(usuario);
    await this.password.fill(password);
    await this.ingresar.click();
  }
}
