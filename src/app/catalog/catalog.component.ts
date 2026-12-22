import { Component, OnInit, OnDestroy, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { ToastController } from '@ionic/angular/lazy';
import { ProductsService, Product, ProductPresentation } from '../services/products.service';
import { CartService } from '../services/cart.service';
import { RealtimeSyncService } from '../services/realtime-sync.service';

@Component({
  selector: 'app-catalog',
  templateUrl: './catalog.component.html',
  styleUrls: ['./catalog.component.scss'],
  standalone: false,
})
export class CatalogComponent implements OnInit, OnDestroy {
  private readonly WHATSAPP_PHONE = '524494559006';

  @ViewChild('cartDialog') cartDialogRef?: ElementRef<HTMLDialogElement>;
  @ViewChild('capacityDialog') capacityDialogRef?: ElementRef<HTMLDialogElement>;
  @ViewChild('categoryDialog') categoryDialogRef?: ElementRef<HTMLDialogElement>;

  products: Product[] = [];
  tipoFiltro: 'individual' | 'paquete' = 'individual';
  categoriaSeleccionada = 'todas';
  busqueda = '';
  mostrarBuscador = false;
  mostrandoFormPedido = false;
  enviandoPedido = false;
  folioPedidoCreado = '';
  pedidoCliente = {
    nombre: '',
    telefono: '',
    empresa: '',
    metodoPago: 'efectivo' as 'efectivo' | 'transferencia',
    tipoComprobante: 'ninguno' as 'ninguno' | 'nota' | 'factura',
    rfc: '',
    razonSocial: '',
    usoCfdi: 'G03',
    regimenFiscal: '',
    correoFactura: '',
    codigoPostal: ''
  };
  busquedaCategoria = '';
  loading = true;

  // Selector rápido de capacidad para productos con múltiples presentaciones
  productoParaCapacidad: Product | null = null;
  confirmandoVaciar = false;

  private syncSub?: Subscription;

  constructor(
    private productsService: ProductsService,
    public cartService: CartService,
    private realtimeSync: RealtimeSyncService,
    private router: Router,
    private toastController: ToastController,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.cargarCatalogo();
    this.syncSub = this.realtimeSync.changes$.subscribe((resource) => {
      if (resource === 'products' || resource === 'resume') {
        this.cargarCatalogo(true);
      }
    });
  }

  ionViewWillEnter() {
    this.cargarCatalogo(true);
  }

  ngOnDestroy() {
    this.syncSub?.unsubscribe();
  }

  cargarCatalogo(silent = false) {
    if (!silent) {
      this.loading = true;
      this.cdr.markForCheck();
    }

    this.productsService.getProducts().subscribe({
      next: (data) => {
        this.products = data;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
        if (!silent) {
          this.mostrarToast('No se pudo conectar con el catálogo de productos.', 'danger');
        }
      }
    });
  }

  trackByProductId(_index: number, item: Product): string | number {
    return item.id || _index;
  }

  get productosIndividualesCount(): number {
    return this.products.filter(p => (p.tipo || 'individual') !== 'paquete').length;
  }

  get paquetesCount(): number {
    return this.products.filter(p => p.tipo === 'paquete').length;
  }

  get categoriasDisponibles(): string[] {
    const cats = new Set<string>();
    for (const p of this.products) {
      const esPaquete = p.tipo === 'paquete';
      if (this.tipoFiltro === 'individual' && esPaquete) continue;
      if (this.tipoFiltro === 'paquete' && !esPaquete) continue;
      if (p.categoria && p.categoria.trim()) {
        cats.add(p.categoria.trim());
      }
    }
    return Array.from(cats).sort((a, b) => a.localeCompare(b, 'es'));
  }

  get categoriasFiltradasModal(): string[] {
    const q = (this.busquedaCategoria || '').toLowerCase().trim();
    if (!q) return this.categoriasDisponibles;
    return this.categoriasDisponibles.filter(c => c.toLowerCase().includes(q));
  }

  contarPorCategoria(cat: string): number {
    return this.products.filter(p => {
      const esPaquete = p.tipo === 'paquete';
      if (this.tipoFiltro === 'individual' && esPaquete) return false;
      if (this.tipoFiltro === 'paquete' && !esPaquete) return false;
      if (cat === 'todas') return true;
      return (p.categoria || 'General').trim() === cat;
    }).length;
  }

  abrirSelectorCategorias() {
    this.busquedaCategoria = '';
    this.cdr.detectChanges();
    const dlg = this.categoryDialogRef?.nativeElement;
    if (dlg && !dlg.open) {
      dlg.showModal();
    }
  }

  cerrarSelectorCategorias() {
    const dlg = this.categoryDialogRef?.nativeElement;
    if (dlg?.open) dlg.close();
    this.cdr.detectChanges();
  }

  seleccionarCategoriaDesdeDialog(cat: string) {
    this.categoriaSeleccionada = cat;
    this.cerrarSelectorCategorias();
  }

  get productosFiltrados(): Product[] {
    const q = (this.busqueda || '').toLowerCase().trim();
    return this.products.filter(p => {
      const esPaquete = p.tipo === 'paquete';
      if (this.tipoFiltro === 'individual' && esPaquete) return false;
      if (this.tipoFiltro === 'paquete' && !esPaquete) return false;

      const matchCat = this.categoriaSeleccionada === 'todas' || (p.categoria || 'General') === this.categoriaSeleccionada;
      if (!matchCat) return false;

      if (!q) return true;
      const enNombre = (p.nombre || '').toLowerCase().includes(q);
      const enDesc = (p.descripcion || '').toLowerCase().includes(q);
      const enPresentaciones = (p.presentaciones || []).some(pres => {
        const nom = typeof pres === 'string' ? pres : pres.nombre;
        return (nom || '').toLowerCase().includes(q);
      });
      const enItemsPaquete = (p.itemsPaquete || []).some(it =>
        it.nombre.toLowerCase().includes(q)
      );

      return enNombre || enDesc || enPresentaciones || enItemsPaquete;
    });
  }

  cambiarTipoFiltro(tipo: 'individual' | 'paquete') {
    if (this.tipoFiltro === tipo) return;
    this.tipoFiltro = tipo;
    this.categoriaSeleccionada = 'todas';
  }

  seleccionarCategoria(cat: string) {
    this.categoriaSeleccionada = cat;
  }

  limpiarFiltros() {
    this.busqueda = '';
    this.categoriaSeleccionada = 'todas';
  }

  abrirDetalle(prod: Product) {
    if (prod.id) {
      this.router.navigate(['/catalog/product', prod.id]);
    }
  }

  getPresNombre(pres: string | ProductPresentation): string {
    if (typeof pres === 'string') return pres;
    return pres?.nombre || '';
  }

  getPrecioResumen(prod: Product): string {
    const precios: number[] = [];
    if (prod.presentaciones && prod.presentaciones.length > 0) {
      for (const p of prod.presentaciones) {
        if (typeof p === 'object' && p !== null && typeof p.precio === 'number' && p.precio > 0) {
          precios.push(p.precio);
        }
      }
    }
    if (precios.length === 0 && typeof prod.precio === 'number' && prod.precio > 0) {
      precios.push(prod.precio);
    }
    if (precios.length === 0) return '';
    const min = Math.min(...precios);
    const max = Math.max(...precios);
    const fmt = (n: number) => '$' + n.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return min === max ? fmt(min) : `${fmt(min)} - ${fmt(max)}`;
  }

  getPrecioOfertaResumen(prod: Product): string {
    if (!prod.enOferta) return '';
    const ofertas: number[] = [];
    if (prod.presentaciones && prod.presentaciones.length > 0) {
      for (const p of prod.presentaciones) {
        if (typeof p === 'object' && p !== null && typeof p.precioOferta === 'number' && p.precioOferta > 0) {
          ofertas.push(p.precioOferta);
        }
      }
    }
    if (ofertas.length === 0 && typeof prod.precioOferta === 'number' && prod.precioOferta > 0) {
      ofertas.push(prod.precioOferta);
    }
    if (ofertas.length === 0) return '';
    const min = Math.min(...ofertas);
    const max = Math.max(...ofertas);
    const fmt = (n: number) => '$' + n.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return min === max ? fmt(min) : `${fmt(min)} - ${fmt(max)}`;
  }

  // --- Carrito y selector rápido de capacidad ---
  agregarAlCarritoRapido(prod: Product, event?: Event) {
    if (event) event.stopPropagation();

    if (prod.tipo !== 'paquete' && prod.presentaciones && prod.presentaciones.length > 1) {
      this.productoParaCapacidad = prod;
      this.cdr.detectChanges();
      const dlg = this.capacityDialogRef?.nativeElement;
      if (dlg && !dlg.open) {
        dlg.showModal();
      }
      return;
    }

    this.cartService.agregar(prod);
    this.cdr.detectChanges();
    this.mostrarToast(`${prod.nombre} agregado a tu lista de cotización.`, 'success');
  }

  confirmarCapacidadYAgregar(pres: string | ProductPresentation) {
    if (!this.productoParaCapacidad) return;
    const nombrePres = this.getPresNombre(pres);
    this.cartService.agregar(this.productoParaCapacidad, nombrePres, 1);
    this.cdr.detectChanges();
    this.mostrarToast(`${this.productoParaCapacidad.nombre} (${nombrePres}) agregado.`, 'success');
    this.cerrarSelectorCapacidad();
  }

  cerrarSelectorCapacidad() {
    const dlg = this.capacityDialogRef?.nativeElement;
    if (dlg?.open) dlg.close();
    this.productoParaCapacidad = null;
    this.cdr.detectChanges();
  }

  abrirCarrito() {
    this.confirmandoVaciar = false;
    this.cdr.detectChanges();
    const dlg = this.cartDialogRef?.nativeElement;
    if (dlg && !dlg.open) {
      dlg.showModal();
    }
  }

  cerrarCarrito() {
    this.confirmandoVaciar = false;
    const dlg = this.cartDialogRef?.nativeElement;
    if (dlg?.open) dlg.close();
    this.cdr.detectChanges();
  }

  onDialogBackdropClick(event: MouseEvent, tipo: 'cart' | 'capacity' | 'category') {
    const dlg = event.currentTarget as HTMLDialogElement;
    if (event.target === dlg) {
      if (tipo === 'cart') this.cerrarCarrito();
      else if (tipo === 'capacity') this.cerrarSelectorCapacidad();
      else this.cerrarSelectorCategorias();
    }
  }

  actualizarCantidadInput(index: number, event: Event) {
    const input = event.target as HTMLInputElement;
    const val = parseInt(input.value, 10);
    if (!isNaN(val) && val > 0) {
      this.cartService.establecerCantidad(index, val);
    }
  }

  solicitarVaciarCarrito() {
    this.confirmandoVaciar = true;
  }

  confirmarVaciarCarrito() {
    this.cartService.vaciar();
    this.confirmandoVaciar = false;
  }

  cancelarVaciarCarrito() {
    this.confirmandoVaciar = false;
  }

  setMetodoPago(metodo: 'efectivo' | 'transferencia'): void {
    this.pedidoCliente.metodoPago = metodo;
    this.cdr.detectChanges();
  }

  setTipoComprobante(tipo: 'ninguno' | 'nota' | 'factura'): void {
    this.pedidoCliente.tipoComprobante = tipo;
    this.cdr.detectChanges();
  }

  confirmarPedidoAutomatico(): void {
    if (this.enviandoPedido) return;
    if (!this.pedidoCliente.nombre.trim() || !this.pedidoCliente.telefono.trim()) {
      void this.mostrarToast('Ingresa tu nombre completo y teléfono para registrar tu pedido.', 'warning');
      return;
    }
    if (this.cartService.items.length === 0) {
      void this.mostrarToast('Tu lista está vacía.', 'warning');
      return;
    }
    this.enviandoPedido = true;
    this.cdr.detectChanges();
    const total = this.cartService.totalPrecio;
    const metodoTxt = this.pedidoCliente.metodoPago === 'transferencia' ? 'Transferencia bancaria' : 'Efectivo';
    const comprobante = this.pedidoCliente.tipoComprobante || 'ninguno';
    const datosFiscales = comprobante === 'factura'
      ? {
          rfc: this.pedidoCliente.rfc.trim().toUpperCase(),
          razonSocial: this.pedidoCliente.razonSocial.trim(),
          usoCfdi: this.pedidoCliente.usoCfdi.trim().toUpperCase(),
          regimenFiscal: this.pedidoCliente.regimenFiscal.trim(),
          correoFactura: this.pedidoCliente.correoFactura.trim(),
          codigoPostal: this.pedidoCliente.codigoPostal.trim()
        }
      : null;
    const payload = {
      clienteNombre: this.pedidoCliente.nombre.trim(),
      clienteTelefono: this.pedidoCliente.telefono.trim(),
      clienteEmpresa: this.pedidoCliente.empresa.trim(),
      origen: 'catalogo_extinfuego',
      metodoPago: this.pedidoCliente.metodoPago,
      tipoComprobante: comprobante,
      datosFiscales,
      notasGenerales: `Método de pago deseado: ${metodoTxt}${comprobante !== 'ninguno' ? ` | Solicita: ${comprobante.toUpperCase()}` : ''}`,
      subtotal: total,
      descuento: 0,
      total,
      items: this.cartService.items.map((it) => ({
        productoId: it.productoId,
        nombre: it.nombre,
        presentacion: it.presentacionSeleccionada || '',
        cantidad: it.cantidad,
        precioUnitario: Number(it.precio) || 0,
        subtotal: (Number(it.precio) || 0) * it.cantidad
      }))
    };

    this.productsService.createOrder(payload).subscribe({
      next: (res) => {
        this.enviandoPedido = false;
        this.mostrandoFormPedido = false;
        this.folioPedidoCreado = res?.order?.folio || 'REGISTRADO';
        this.cartService.vaciar();
        this.cdr.detectChanges();
        void this.mostrarToast(`¡Tu pedido ha sido realizado! Folio: ${this.folioPedidoCreado}. En breve se comunicarán contigo.`, 'success');
      },
      error: (err) => {
        this.enviandoPedido = false;
        this.cdr.detectChanges();
        void this.mostrarToast(err?.error?.error || 'No se pudo registrar tu pedido. Intenta de nuevo.', 'danger');
      }
    });
  }

  enviarCotizacionPorWhatsApp() {
    const mensaje = this.cartService.generarMensajeWhatsApp(this.pedidoCliente.metodoPago);
    if (!mensaje) {
      this.mostrarToast('Tu lista de cotización está vacía.', 'warning');
      return;
    }
    const url = `https://wa.me/${this.WHATSAPP_PHONE}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  contactarAsesorWhatsApp() {
    const mensaje = 'Hola EXTINFUEGO, me gustaría recibir asesoría y cotización de extintores o servicios NOM-154.';
    const url = `https://wa.me/${this.WHATSAPP_PHONE}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  private async mostrarToast(message: string, color: 'success' | 'warning' | 'danger') {
    const toast = await this.toastController.create({
      message,
      duration: 2400,
      position: 'bottom',
      color
    });
    await toast.present();
  }
}
