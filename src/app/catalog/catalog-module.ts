import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular/lazy';

import { CatalogRoutingModule } from './catalog-routing-module';
import { CatalogComponent } from './catalog.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    CatalogRoutingModule
  ],
  declarations: [CatalogComponent]
})
export class CatalogModule { }
