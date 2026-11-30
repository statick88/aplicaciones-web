import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { LoginComponent } from './login.component';

describe('login form accessibility and validation', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('labels fields and disables submission until valid and while loading', () => {
    TestBed.configureTestingModule({providers: [
      provideHttpClient(), provideRouter([]),
      {provide: ActivatedRoute, useValue: {snapshot: {queryParamMap: convertToParamMap({})}}}
    ]});
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const button = host.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(host.querySelector('label[for=username]')?.textContent).toContain('Usuario');
    expect(host.querySelector('label[for=password]')?.textContent).toContain('Contraseña');
    expect(host.querySelector('input#password')?.getAttribute('type')).toBe('password');
    expect(button.disabled).toBe(true);
    fixture.componentInstance.form.setValue({username: '   ', password: 'abc'});
    expect(fixture.componentInstance.form.invalid).toBe(true);
    fixture.componentInstance.form.setValue({username: 'estudiante', password: 'Aprende-Web-6!'});
    fixture.detectChanges();
    expect(button.disabled).toBe(false);
    fixture.componentInstance.auth.loading.set(true);
    fixture.detectChanges();
    expect(button.disabled).toBe(true);
  });
});
