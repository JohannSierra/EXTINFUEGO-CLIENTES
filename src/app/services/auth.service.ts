import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface User {
  id?: string;
  nombre: string;
  telefono: string;
  rol: 'admin' | 'tecnico' | 'operador' | 'cliente';
}

export interface AuthResponse {
  message: string;
  token: string;
  user: User;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = 'https://backend-ef-sp.onrender.com/api';
  private tokenKey = 'extinfuego_token';
  private userKey = 'extinfuego_user';

  constructor(private http: HttpClient) {}

  login(telefono: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/auth/login`, {
      telefono: telefono.trim(),
      password
    }).pipe(
      tap(res => {
        if (res.token && res.user) {
          this.saveSession(res.token, res.user);
        }
      })
    );
  }

  register(userData: { nombre: string; telefono: string; password: string; rol: string }): Observable<any> {
    const token = this.getToken();
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token || ''}`
    });

    return this.http.post(`${this.apiUrl}/auth/register`, userData, { headers });
  }

  saveSession(token: string, user: User): void {
    localStorage.setItem(this.tokenKey, token);
    localStorage.setItem(this.userKey, JSON.stringify(user));
  }

  clearSession(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  getUser(): User | null {
    const userStr = localStorage.getItem(this.userKey);
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  isAdmin(): boolean {
    const user = this.getUser();
    return user?.rol === 'admin';
  }
}
