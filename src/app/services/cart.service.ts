import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Product } from './products.service';

export interface CartItem {
  productoId: string;
  nombre: string;
  categoria?: string;
  presentacionSeleccionada?: string;
  tipo: 'individual' | 'paquete';
  cantidad: number;
  precio?: number;
  imagenBase64?: string | null;
  itemsPaquete?: { nombre: string; cantidad: number }[];
}

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private readonly CART_KEY = 'extinfuego_quote_cart';
  private itemsSubject = new BehaviorSubject<CartItem[]>([]);
  public items$ = this.itemsSubject.asObservable();

  constructor() {
    this.cargarCarrito();
  }

  private cargarCarrito(): void {
    try {
      const data = localStorage.getItem(this.CART_KEY);
      if (data) {
        this.itemsSubject.next(JSON.parse(data));
      }
    } catch {
      this.itemsSubject.next([]);
    }
  }

  private guardarCarrito(): void {
    try {
      localStorage.setItem(this.CART_KEY, JSON.stringify(this.itemsSubject.value));
    } catch {}
  }

  public get items(): CartItem[] {
    return this.itemsSubject.value;
  }

  public get totalItems(): number {
    return this.itemsSubject.value.reduce((acc, it) => acc + it.cantidad, 0);
  }

  public get totalPrecio(): number {
    return this.itemsSubject.value.reduce((acc, it) => acc + (Number(it.precio) || 0) * it.cantidad, 0);
  }

  public agregar(producto: Product, presentacion?: string, cantidad: number = 1): void {
    const actuales = [...this.itemsSubject.value];
    const pres = presentacion || (producto.presentaciones && producto.presentaciones.length > 0
      ? (typeof producto.presentaciones[0] === 'string' ? producto.presentaciones[0] : producto.presentaciones[0].nombre)
      : '');

    const index = actuales.findIndex(it =>
      it.productoId === producto.id && it.presentacionSeleccionada === pres
    );

    const matchedPres = producto.presentaciones?.find(
      p => (typeof p === 'string' ? p : p.nombre) === pres
    );
    const precioPres = matchedPres && typeof matchedPres !== 'string'
      ? (matchedPres.precioOferta && Number(matchedPres.precioOferta) > 0 ? Number(matchedPres.precioOferta) : Number(matchedPres.precio || 0))
      : 0;
    let precioFinal = precioPres > 0
      ? precioPres
      : Number(producto.enOferta && producto.precioOferta && Number(producto.precioOferta) > 0 ? producto.precioOferta : producto.precio) || 0;
    if (precioFinal <= 0 && Array.isArray(producto.presentaciones)) {
      const firstPriced = producto.presentaciones.find(
        (p: any) => typeof p === 'object' && p !== null && Number(p.precio || 0) > 0
      ) as any;
      if (firstPriced) {
        precioFinal = Number(firstPriced.precioOferta && Number(firstPriced.precioOferta) > 0 ? firstPriced.precioOferta : firstPriced.precio);
      }
    }

    if (index > -1) {
      actuales[index].cantidad += cantidad;
      actuales[index].precio = precioFinal;
    } else {
      actuales.push({
        productoId: producto.id || '',
        nombre: producto.nombre,
        categoria: producto.categoria || 'General',
        presentacionSeleccionada: pres,
        tipo: producto.tipo === 'paquete' ? 'paquete' : 'individual',
        cantidad: cantidad > 0 ? cantidad : 1,
        precio: precioFinal,
        imagenBase64: producto.imagenBase64 || null,
        itemsPaquete: producto.itemsPaquete?.map(it => ({ nombre: it.nombre, cantidad: it.cantidad }))
      });
    }

    this.itemsSubject.next(actuales);
    this.guardarCarrito();
  }

  public cambiarCantidad(index: number, delta: number): void {
    const actuales = [...this.itemsSubject.value];
    if (actuales[index]) {
      actuales[index].cantidad += delta;
      if (actuales[index].cantidad <= 0) {
        actuales.splice(index, 1);
      }
      this.itemsSubject.next(actuales);
      this.guardarCarrito();
    }
  }

  public establecerCantidad(index: number, cantidad: number): void {
    const actuales = [...this.itemsSubject.value];
    if (!actuales[index]) return;
    const valor = Math.floor(Number(cantidad));
    if (isNaN(valor) || valor <= 0) {
      actuales.splice(index, 1);
    } else {
      actuales[index].cantidad = Math.min(valor, 999);
    }
    this.itemsSubject.next(actuales);
    this.guardarCarrito();
  }

  public cantidadDeProducto(productoId?: string): number {
    if (!productoId) return 0;
    return this.itemsSubject.value
      .filter(it => it.productoId === productoId)
      .reduce((acc, it) => acc + it.cantidad, 0);
  }

  public eliminar(index: number): void {
    const actuales = [...this.itemsSubject.value];
    actuales.splice(index, 1);
    this.itemsSubject.next(actuales);
    this.guardarCarrito();
  }

  public vaciar(): void {
    this.itemsSubject.next([]);
    this.guardarCarrito();
  }

  public generarMensajeWhatsApp(metodoPago?: 'efectivo' | 'transferencia'): string {
    const items = this.itemsSubject.value;
    if (items.length === 0) return '';

    let msg = '👋 *¡Hola EXTINFUEGO!* Me gustaría solicitar una cotización formal para los siguientes equipos y paquetes:\n\n';

    items.forEach((it, idx) => {
      const tipoIcon = it.tipo === 'paquete' ? '📦 *[PAQUETE]*' : '🧯';
      const presInfo = it.presentacionSeleccionada ? ` (${it.presentacionSeleccionada})` : '';
      const subtotalItem = (Number(it.precio) || 0) * it.cantidad;
      const precioInfo = subtotalItem > 0 ? ` — $${subtotalItem.toFixed(2)} MXN` : '';
      msg += `${idx + 1}. ${tipoIcon} *${it.nombre}*${presInfo} — *Cant:* ${it.cantidad}${precioInfo}\n`;
      if (it.tipo === 'paquete' && it.itemsPaquete && it.itemsPaquete.length > 0) {
        msg += `   _Incluye: ${it.itemsPaquete.map(ip => `${ip.cantidad}x ${ip.nombre}`).join(', ')}_\n`;
      }
    });

    const totalEstimado = items.reduce((acc, it) => acc + (Number(it.precio) || 0) * it.cantidad, 0);
    msg += `\n📍 *Total de partidas:* ${items.length} (Total de piezas/paquetes: ${this.totalItems})\n`;
    if (totalEstimado > 0) {
      msg += `💰 *Total estimado:* $${totalEstimado.toFixed(2)} MXN\n`;
    }
    const metodoTxt = metodoPago === 'transferencia' ? 'Transferencia bancaria' : 'Efectivo';
    msg += `💳 *Método de pago deseado:* ${metodoTxt}\n`;
    msg += `\n¿Podrían brindarme información sobre existencias, entrega y cotización formal? Gracias.`;

    return msg;
  }
}

