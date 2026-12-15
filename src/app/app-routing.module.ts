import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    redirectTo: 'catalog',
    pathMatch: 'full'
  },
  {
    path: 'catalog/product/:id',
    loadChildren: () => import('./catalog/product-detail/product-detail.module').then(m => m.ProductDetailPageModule)
  },
  {
    path: 'catalog',
    loadChildren: () => import('./catalog/catalog-module').then(m => m.CatalogModule)
  },
  {
    path: 'home',
    loadChildren: () => import('./home/home.module').then(m => m.HomePageModule)
  },
  {
    path: '**',
    redirectTo: 'catalog'
  },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
