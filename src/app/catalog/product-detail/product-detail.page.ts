import { Component, OnInit, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastController } from '@ionic/angular/lazy';
import { ProductsService, Product, ProductPresentation } from '../../services/products.service';
import { CartService } from '../../services/cart.service';

@Component({
  selector: 'app-product-detail',
  templateUrl: './product-detail.page.html',
  styleUrls: ['./product-detail.page.scss'],
  standalone: false,
})
export class ProductDetailPage implements OnInit {
  productId: string | null = null;
  product: Product | null = null;
  loading: boolean = true;
  error: string | null = null;

  // Presentación seleccionada
  presentacionSeleccionada: string = '';

  // Cantidad seleccionada (tipo e-commerce)
  cantidad: number = 1;

  // Productos relacionados
  productosRelacionados: Product[] = [];
  loadingRelacionados: boolean = false;

  @ViewChild('cartDialog') cartDialogRef?: ElementRef<HTMLDialogElement>;
  confirmandoVaciar = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private productsService: ProductsService,
    public cartService: CartService,
    private toastCtrl: ToastController,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      this.productId = params.get('id');
      if (this.productId) {
        this.cargarProducto(this.productId);
      } else {
        this.error = 'No se especificó un producto válido';
        this.loading = false;
      }
    });
  }

  cargarProducto(id: string) {
    this.loading = true;
    this.error = null;
    this.cantidad = 1;
    this.cdr.detectChanges();

    this.productsService.getProductById(id).subscribe({
      next: (prod) => {
        this.product = prod;
        if (prod.presentaciones && prod.presentaciones.length > 0) {
          this.presentacionSeleccionada = this.getPresNombre(prod.presentaciones[0]);
        } else {
          this.presentacionSeleccionada = '';
        }
        this.loading = false;
        this.cdr.detectChanges();

        // Cargar productos relacionados por categoría
        this.cargarRelacionados(prod);
      },
      error: (err) => {
        console.error('Error al cargar producto:', err);
        this.error = 'No se pudo encontrar el producto o fue retirado.';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  cargarRelacionados(currentProd: Product) {
    this.loadingRelacionados = true;
    this.productsService.getProducts().subscribe({
      next: (allProds) => {
        // Filtrar productos de la misma categoría o tipo, excluyendo el actual
        const filtered = allProds.filter(p => {
          if (p.id === currentProd.id) return false;
          // Si ambos son del mismo tipo o comparten categoría
          if (currentProd.tipo === 'paquete') {
            return p.tipo === 'paquete';
          }
          if (currentProd.categoria && p.categoria) {
            return p.categoria.toLowerCase() === currentProd.categoria.toLowerCase();
          }
          return p.tipo === currentProd.tipo;
        });

        // Si hay pocos, rellenar con otros
        if (filtered.length < 4) {
          const others = allProds.filter(p => p.id !== currentProd.id && !filtered.some(f => f.id === p.id));
          this.productosRelacionados = [...filtered, ...others].slice(0, 6);
        } else {
          this.productosRelacionados = filtered.slice(0, 6);
        }

        this.loadingRelacionados = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loadingRelacionados = false;
        this.cdr.detectChanges();
      }
    });
  }

  seleccionarPresentacion(pres: string | ProductPresentation) {
    this.presentacionSeleccionada = this.getPresNombre(pres);
    if (typeof pres === 'object' && pres !== null && pres.imagenBase64) {
      this.imagenSeleccionada = pres.imagenBase64;
    } else {
      this.imagenSeleccionada = null;
    }
  }

  imagenSeleccionada: string | null = null;
  activeGalleryIndex = 0;

  getDisplayImage(): string | null {
    if (this.imagenSeleccionada) {
      return this.imagenSeleccionada;
    }
    return this.product?.imagenBase64 || null;
  }

  getGalleryImages(): string[] {
    const imgs: string[] = [];
    const pushUnique = (img?: string | null) => {
      if (img && !imgs.includes(img)) imgs.push(img);
    };
    pushUnique(this.imagenSeleccionada);
    pushUnique(this.product?.imagenBase64);
    if (Array.isArray(this.product?.imagenesAdicionales)) {
      for (const extra of this.product!.imagenesAdicionales) {
        pushUnique(extra);
      }
    }
    return imgs;
  }

  onGalleryScroll(event: Event) {
    const el = event.target as HTMLElement;
    if (!el || el.clientWidth <= 0) return;
    this.activeGalleryIndex = Math.round(el.scrollLeft / el.clientWidth);
  }

  goToGallerySlide(index: number, trackEl: HTMLElement) {
    this.activeGalleryIndex = index;
    trackEl.scrollTo({ left: index * trackEl.clientWidth, behavior: 'smooth' });
  }

  stepGallerySlide(delta: number, total: number, trackEl: HTMLElement) {
    if (total <= 1) return;
    const next = (this.activeGalleryIndex + delta + total) % total;
    this.goToGallerySlide(next, trackEl);
  }

  getPresNombre(pres: string | ProductPresentation): string {
    if (typeof pres === 'string') return pres;
    return pres?.nombre || '';
  }

  getPresPrecio(pres: string | ProductPresentation): number | null {
    if (typeof pres === 'object' && pres !== null && pres.precio !== undefined && pres.precio !== null) {
      return pres.precio;
    }
    return null;
  }

  getPrecioActual(): number {
    if (!this.product) return 0;
    if (this.presentacionSeleccionada && this.product.presentaciones) {
      const match = this.product.presentaciones.find(p => this.getPresNombre(p) === this.presentacionSeleccionada);
      if (match) {
        const precio = this.getPresPrecio(match);
        if (precio !== null && precio > 0) return precio;
      }
    }
    return this.product.precio || 0;
  }

  getPrecioOfertaActual(): number | null {
    if (!this.product || !this.product.enOferta) return null;
    if (this.presentacionSeleccionada && this.product.presentaciones) {
      const match = this.product.presentaciones.find(p => this.getPresNombre(p) === this.presentacionSeleccionada);
      if (match && typeof match === 'object' && match !== null && typeof match.precioOferta === 'number' && match.precioOferta > 0) {
        return match.precioOferta;
      }
    }
    if (typeof this.product.precioOferta === 'number' && this.product.precioOferta > 0) {
      return this.product.precioOferta;
    }
    return null;
  }

  decrementarCantidad() {
    if (this.cantidad > 1) {
      this.cantidad--;
    }
  }

  incrementarCantidad() {
    this.cantidad++;
  }

  agregarAlCarrito() {
    if (!this.product) return;
    this.cartService.agregar(this.product, this.presentacionSeleccionada, this.cantidad);
    this.mostrarToast(`¡${this.cantidad}x ${this.product.nombre} añadido a tu lista de cotización!`, 'success');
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

  onDialogBackdropClick(event: MouseEvent) {
    const dlg = event.currentTarget as HTMLDialogElement;
    if (event.target === dlg) {
      this.cerrarCarrito();
    }
  }

  actualizarCantidadInput(index: number, event: Event) {
    const input = event.target as HTMLInputElement;
    const val = parseInt(input.value, 10);
    if (!isNaN(val) && val > 0) {
      this.cartService.establecerCantidad(index, val);
    }
  }

  confirmarVaciarCarrito() {
    this.cartService.vaciar();
    this.confirmandoVaciar = false;
  }

  verProducto(id?: string) {
    if (!id) return;
    this.router.navigate(['/catalog/product', id]);
  }

  volverAlCatalogo() {
    this.router.navigate(['/catalog']);
  }

  contactarWhatsAppDirecto() {
    if (!this.product) return;
    const tel = '524494559006';
    const presText = this.presentacionSeleccionada ? ` (Presentación: ${this.presentacionSeleccionada})` : '';
    const msg = `Hola EXTINFUEGO, me interesa cotizar ${this.cantidad}x de "${this.product.nombre}"${presText}. ¿Me podrían brindar detalles de disponibilidad y tiempo de entrega?`;
    const url = `https://wa.me/${tel}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  }

  enviarCotizacionWhatsApp() {
    if (this.cartService.items.length === 0) return;
    const msg = this.cartService.generarMensajeWhatsApp();
    const url = `https://wa.me/524494559006?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
    this.cartService.vaciar();
    this.cerrarCarrito();
    this.mostrarToast('¡Cotización enviada a WhatsApp! Un asesor te responderá enseguida.', 'success');
  }

  private async mostrarToast(mensaje: string, color: 'success' | 'warning' | 'danger' = 'success') {
    const toast = await this.toastCtrl.create({
      message: mensaje,
      duration: 2500,
      position: 'bottom',
      color: color
    });
    await toast.present();
  }
}
