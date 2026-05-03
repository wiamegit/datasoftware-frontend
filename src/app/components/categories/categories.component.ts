import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';

interface Category {
  id: number;
  nom: string;
  description: string;
  nb_produits?: number;
  created_at?: string;
}

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './categories.component.html',
  styleUrls: ['./categories.component.css']
})
export class CategoriesComponent implements OnInit {
  
  categories: Category[] = [];
  currentUser: any = null;
  
  // Modal
  showModal: boolean = false;
  isEditMode: boolean = false;
  selectedCategory: Category = { id: 0, nom: '', description: '' };

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  ngOnInit() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      this.currentUser = JSON.parse(userData);
    } else {
      this.router.navigate(['/login']);
      return;
    }

    this.loadCategories();
  }

  loadCategories() {
    console.log('📂 Chargement des catégories');
    
    this.http.get<Category[]>('https://datasoftware-backend-production.up.railway.app/api/categories')
      .subscribe({
        next: (categories) => {
          console.log('✅ Catégories reçues:', categories.length);
          this.categories = categories;
        },
        error: (error) => {
          console.error('❌ Erreur chargement catégories:', error);
          alert('Erreur lors du chargement des catégories');
        }
      });
  }

  openCreateModal() {
    this.isEditMode = false;
    this.selectedCategory = { id: 0, nom: '', description: '' };
    this.showModal = true;
  }

  openEditModal(category: Category) {
    this.isEditMode = true;
    this.selectedCategory = { ...category };
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
    this.selectedCategory = { id: 0, nom: '', description: '' };
  }

  saveCategory() {
    if (!this.selectedCategory.nom) {
      alert('Le nom est requis');
      return;
    }

    if (this.isEditMode) {
      // Mise à jour
      this.http.put(`https://datasoftware-backend-production.up.railway.app/api/categories/${this.selectedCategory.id}`, {
        nom: this.selectedCategory.nom,
        description: this.selectedCategory.description
      }).subscribe({
        next: () => {
          console.log('✅ Catégorie mise à jour');
          alert('Catégorie mise à jour avec succès !');
          this.loadCategories();
          this.closeModal();
        },
        error: (error) => {
          console.error('❌ Erreur mise à jour:', error);
          alert('Erreur lors de la mise à jour');
        }
      });
    } else {
      // Création
      this.http.post('https://datasoftware-backend-production.up.railway.app/api/categories', {
        nom: this.selectedCategory.nom,
        description: this.selectedCategory.description
      }).subscribe({
        next: () => {
          console.log('✅ Catégorie créée');
          alert('Catégorie créée avec succès !');
          this.loadCategories();
          this.closeModal();
        },
        error: (error) => {
          console.error('❌ Erreur création:', error);
          alert('Erreur lors de la création');
        }
      });
    }
  }

  deleteCategory(category: Category) {
    if (!confirm(`Voulez-vous vraiment supprimer la catégorie "${category.nom}" ?`)) {
      return;
    }

    this.http.delete(`https://datasoftware-backend-production.up.railway.app/api/categories/${category.id}`)
      .subscribe({
        next: () => {
          console.log('✅ Catégorie supprimée');
          alert('Catégorie supprimée avec succès !');
          this.loadCategories();
        },
        error: (error) => {
          console.error('❌ Erreur suppression:', error);
          if (error.error && error.error.message) {
            alert(error.error.message);
          } else {
            alert('Erreur lors de la suppression');
          }
        }
      });
  }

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
}
