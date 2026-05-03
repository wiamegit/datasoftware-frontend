import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';

interface User {
  id?: number;
  nom: string;
  email: string;
  password?: string;
  role: string;
  created_at?: string;
}

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.css']
})
export class UsersComponent implements OnInit {
  private apiUrl = 'https://datasoftware-backend-production.up.railway.app/api';
  
  users: User[] = [];
  filteredUsers: User[] = [];
  searchQuery: string = '';
  
  // Modal
  showModal: boolean = false;
  isEditMode: boolean = false;
  selectedUser: User = {
    nom: '',
    email: '',
    password: '',
    role: 'CAISSIER'
  };
  
  // Toast
  showToast: boolean = false;
  toastMessage: string = '';
  
  currentUser: any = null;

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  ngOnInit() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      this.currentUser = JSON.parse(userData);
    }
    this.loadUsers();
  }

  // ========================================
  // CHARGEMENT DES DONNÉES
  // ========================================

  loadUsers() {
    this.http.get<User[]>(`${this.apiUrl}/users`)
      .subscribe({
        next: (users) => {
          this.users = users;
          this.filteredUsers = users;
        },
        error: (error) => {
          console.error('Erreur chargement utilisateurs:', error);
          this.showToastMessage('Erreur lors du chargement');
        }
      });
  }

  // ========================================
  // FILTRES
  // ========================================

  onSearchChange() {
    if (!this.searchQuery.trim()) {
      this.filteredUsers = this.users;
      return;
    }

    const query = this.searchQuery.toLowerCase();
    this.filteredUsers = this.users.filter(user =>
      user.nom.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query) ||
      user.role.toLowerCase().includes(query)
    );
  }

  clearSearch() {
    this.searchQuery = '';
    this.filteredUsers = this.users;
  }

  // ========================================
  // MODAL
  // ========================================

  openCreateModal() {
    this.isEditMode = false;
    this.selectedUser = {
      nom: '',
      email: '',
      password: '',
      role: 'CAISSIER'
    };
    this.showModal = true;
  }

  openEditModal(user: User) {
    this.isEditMode = true;
    this.selectedUser = {
      ...user,
      password: '' // Ne pas afficher le mot de passe
    };
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
  }

  saveUser() {
    // Validation
    if (!this.selectedUser.nom || !this.selectedUser.email) {
      this.showToastMessage('Nom et email sont requis');
      return;
    }

    if (!this.isEditMode && !this.selectedUser.password) {
      this.showToastMessage('Le mot de passe est requis pour un nouvel utilisateur');
      return;
    }

    // Validation email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.selectedUser.email)) {
      this.showToastMessage('Email invalide');
      return;
    }

    const userData = {
      nom: this.selectedUser.nom,
      email: this.selectedUser.email,
      role: this.selectedUser.role,
      ...(this.selectedUser.password && { password: this.selectedUser.password })
    };

    if (this.isEditMode) {
      // Mise à jour
      this.http.put(`${this.apiUrl}/users/${this.selectedUser.id}`, userData)
        .subscribe({
          next: () => {
            this.loadUsers();
            this.closeModal();
            this.showToastMessage('✅ Utilisateur mis à jour avec succès !');
          },
          error: (error) => {
            console.error('Erreur:', error);
            this.showToastMessage('❌ Erreur lors de la mise à jour');
          }
        });
    } else {
      // Création
      this.http.post(`${this.apiUrl}/users`, userData)
        .subscribe({
          next: () => {
            this.loadUsers();
            this.closeModal();
            this.showToastMessage('✅ Utilisateur créé avec succès !');
          },
          error: (error) => {
            console.error('Erreur:', error);
            const message = error.error?.message || 'Erreur lors de la création';
            this.showToastMessage('❌ ' + message);
          }
        });
    }
  }

  deleteUser(user: User) {
    if (user.id === this.currentUser?.id) {
      this.showToastMessage('⚠️ Vous ne pouvez pas supprimer votre propre compte');
      return;
    }

    if (confirm(`Voulez-vous vraiment supprimer l'utilisateur "${user.nom}" ?`)) {
      this.http.delete(`${this.apiUrl}/users/${user.id}`)
        .subscribe({
          next: () => {
            this.loadUsers();
            this.showToastMessage('✅ Utilisateur supprimé avec succès !');
          },
          error: (error) => {
            console.error('Erreur:', error);
            this.showToastMessage('❌ Erreur lors de la suppression');
          }
        });
    }
  }

  // ========================================
  // UTILITAIRES
  // ========================================

  getRoleBadgeClass(role: string): string {
    return role === 'ADMIN' ? 'role-admin' : 'role-caissier';
  }

  getRoleLabel(role: string): string {
    return role === 'ADMIN' ? '👑 Administrateur' : '👤 Caissier';
  }

  showToastMessage(message: string) {
    this.toastMessage = message;
    this.showToast = true;
    setTimeout(() => {
      this.showToast = false;
    }, 3000);
  }

  // ========================================
  // NAVIGATION
  // ========================================

  goToDashboard() {
    this.router.navigate(['/dashboard']);
  }

  goToPOS() {
    this.router.navigate(['/pos']);
  }

  goToProducts() {
    this.router.navigate(['/products']);
  }

  goToHistory() {
    this.router.navigate(['/history']);
  }

  logout() {
    if (confirm('Voulez-vous vraiment vous déconnecter ?')) {
      localStorage.removeItem('token');
      localStorage.removeItem('currentUser');
      this.router.navigate(['/login']);
    }
  }

  getCurrentUserName(): string {
    return this.currentUser?.nom || 'Utilisateur';
  }

  getCurrentUserInitial(): string {
    const name = this.getCurrentUserName();
    return name.charAt(0).toUpperCase();
  }
}
