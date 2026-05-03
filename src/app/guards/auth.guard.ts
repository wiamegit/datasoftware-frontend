import { inject } from '@angular/core';
import { Router } from '@angular/router';

export const authGuard = () => {
  const router = inject(Router);
  const token = localStorage.getItem('token');
  const currentUser = localStorage.getItem('currentUser');
  
  console.log('🔒 Auth Guard vérifié, utilisateur:', token && currentUser ? 'Connecté' : 'Non connecté');
  
  if (token && currentUser) {
    return true;
  } else {
    console.log('❌ Pas d\'utilisateur, redirection vers login');
    router.navigate(['/login']);
    return false;
  }
};
