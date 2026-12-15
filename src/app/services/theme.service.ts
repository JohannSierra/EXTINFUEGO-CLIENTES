import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type AppTheme = 'dark' | 'light';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private currentThemeSubject = new BehaviorSubject<AppTheme>('dark');
  public currentTheme$ = this.currentThemeSubject.asObservable();
  private mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

  constructor() {
    this.initSystemThemeListener();
  }

  private initSystemThemeListener(): void {
    // Aplicar el tema actual del dispositivo
    this.applyTheme(this.mediaQuery.matches ? 'dark' : 'light');

    // Escuchar cambios automáticos en tiempo real cuando el usuario cambie el tema en su dispositivo
    this.mediaQuery.addEventListener('change', (e: MediaQueryListEvent) => {
      this.applyTheme(e.matches ? 'dark' : 'light');
    });
  }

  public get currentTheme(): AppTheme {
    return this.currentThemeSubject.value;
  }

  public isDark(): boolean {
    return this.currentThemeSubject.value === 'dark';
  }

  public toggleTheme(): void {
    const next = this.currentTheme === 'dark' ? 'light' : 'dark';
    this.applyTheme(next);
  }

  private applyTheme(theme: AppTheme): void {
    this.currentThemeSubject.next(theme);
    const isDark = theme === 'dark';
    document.body.classList.toggle('dark', isDark);
    document.documentElement.classList.toggle('ion-palette-dark', isDark);
    document.body.classList.toggle('light', !isDark);
  }
}
