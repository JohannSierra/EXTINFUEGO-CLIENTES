import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';

export interface ProductPresentation {
  nombre: string;
  precio?: number | null;
  precioOferta?: number | null;
  imagenBase64?: string | null;
}

export interface PackageItem {
  productoId?: string;
  nombre: string;
  cantidad: number;
  presentacion?: string;
}

export interface Product {
  id?: string;
  nombre: string;
  descripcion?: string;
  precio: number;
  enOferta?: boolean;
  precioOferta?: number | null;
  categoria?: string;
  tipo?: 'individual' | 'paquete';
  itemsPaquete?: PackageItem[];
  presentaciones: (string | ProductPresentation)[];
  imagenBase64?: string | null;
  imagenesAdicionales?: string[];
  createdAt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ProductsService {
  private apiUrl = 'https://backend-ef-sp.onrender.com/api/products';

  constructor(private http: HttpClient, private authService: AuthService) {}

  private getAuthHeaders(): HttpHeaders {
    const token = this.authService.getToken();
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token || ''}`
    });
  }

  getProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.apiUrl}?lite=1`);
  }

  getProductById(id: string): Observable<Product> {
    return this.http.get<Product>(`${this.apiUrl}/${id}`);
  }

  getCategories(): Observable<string[]> {
    return this.http.get<string[]>(`${this.apiUrl}/categories`);
  }

  createOrder(payload: any): Observable<{ message: string; order: any }> {
    return this.http.post<{ message: string; order: any }>('https://backend-ef-sp.onrender.com/api/orders', payload);
  }

  createProduct(product: {
    nombre: string;
    descripcion?: string;
    precio: number;
    categoria?: string;
    tipo?: 'individual' | 'paquete';
    itemsPaquete?: PackageItem[];
    presentaciones: (string | ProductPresentation)[];
    imagenBase64?: string | null;
  }): Observable<{ message: string; product: Product }> {
    return this.http.post<{ message: string; product: Product }>(
      this.apiUrl,
      product,
      { headers: this.getAuthHeaders() }
    );
  }

  updateProduct(id: string, product: {
    nombre: string;
    descripcion?: string;
    precio: number;
    categoria?: string;
    tipo?: 'individual' | 'paquete';
    itemsPaquete?: PackageItem[];
    presentaciones: (string | ProductPresentation)[];
    imagenBase64?: string | null;
  }): Observable<{ message: string; product: Product }> {
    return this.http.put<{ message: string; product: Product }>(
      `${this.apiUrl}/${id}`,
      product,
      { headers: this.getAuthHeaders() }
    );
  }

  deleteProduct(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.apiUrl}/${id}`,
      { headers: this.getAuthHeaders() }
    );
  }

  /**
   * Lee el archivo localmente a Data URL para previsualizarlo y enviarlo al servidor
   * No realiza ningún procesamiento pesado en el navegador; el backend comprime con sharp
   */
  readFileAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!file.type.match(/image.*/)) {
        return reject(new Error('El archivo seleccionado no es una imagen válida'));
      }

      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Error al leer el archivo de imagen'));
      reader.readAsDataURL(file);
    });
  }
}
