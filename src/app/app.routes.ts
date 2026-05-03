import { Routes } from '@angular/router';
import { LoginComponent } from './components/login/login.component';
import { DashboardComponent } from './components/dashboard/dashboard';
import { PosComponent } from './components/pos/pos.component';
import { ProductsComponent } from './components/products/products';
import { HistoryComponent } from './components/history/history.component';
import { authGuard } from './guards/auth.guard';
import { UsersComponent } from './components/users/users.component';
import { ClientsComponent } from './pages/clients/clients';
import { FournisseursComponent } from './pages/fournisseurs/fournisseurs';
import { DevisComponent } from './pages/devis/devis';

export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'pos', component: PosComponent, canActivate: [authGuard] },
  { path: 'products', component: ProductsComponent, canActivate: [authGuard] },
  { path: 'history', component: HistoryComponent, canActivate: [authGuard] },
  { path: 'users', component: UsersComponent, canActivate: [authGuard] },
  { path: 'clients', component: ClientsComponent, canActivate: [authGuard] },
  { path: 'fournisseurs', component: FournisseursComponent, canActivate: [authGuard] },
  { path: 'devis', component: DevisComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: '/login' }
];
