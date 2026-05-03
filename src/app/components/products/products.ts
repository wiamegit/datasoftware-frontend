import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import * as XLSX from 'xlsx';

interface Category {
  id: number;
  nom: string;
  description: string;
  parent_id: number | null;
  nb_produits?: number;
  children?: Category[];
}

interface Product {
  id?: number;
  nom: string;
  prix_vente: number;
  code_barre: string;
  description: string;
  stock_quantite: number;
  stock_alerte: number;
  category_id: number;
  category_nom?: string;
}

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './products.html',
  styleUrls: ['./products.css']
})
export class ProductsComponent implements OnInit {
  private apiUrl = 'https://datasoftware-backend-production.up.railway.app/api';
  
  // Produits
  products: Product[] = [];
  filteredProducts: Product[] = [];
  
  // Catégories
  categories: Category[] = [];
  flatCategories: any[] = []; // Liste plate pour le dropdown
  
  // Filtres
  searchQuery: string = '';
  selectedCategoryFilter: number = 0;
  
  // Modal Produit
  showProductModal: boolean = false;
  isEditMode: boolean = false;
  selectedProduct: any = {
    nom: '',
    prix_vente: 0,
    code_barre: '',
    description: '',
    stock_quantite: 0,
    stock_alerte: 5,
    category_id: 0
  };
  
  // Modal Catégories
  showCategoryModal: boolean = false;
  editingCategory: Category | null = null;
  categoryForm: any = {
    nom: '',
    description: '',
    parent_id: null
  };
  showCategoryToast: boolean = false;
  categoryToastMessage: string = '';
  
  // Utilisateur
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
    
    this.loadProducts();
    this.loadCategories();
  }

  // ========================================
  // GESTION DES PRODUITS
  // ========================================

  loadProducts() {
    this.http.get<Product[]>(`${this.apiUrl}/products`)
      .subscribe({
        next: (products) => {
          this.products = products;
          this.filteredProducts = products;
        },
        error: (error) => {
          console.error('Erreur chargement produits:', error);
        }
      });
  }

  loadCategories() {
    // Charger la liste hiérarchique pour le modal
    this.http.get<Category[]>(`${this.apiUrl}/categories`)
      .subscribe({
        next: (categories) => {
          this.categories = categories;
          this.buildFlatCategoriesList();
        },
        error: (error) => {
          console.error('Erreur chargement catégories:', error);
        }
      });
  }

  /**
   * Construit une liste plate des catégories pour le dropdown
   * avec indentation visuelle pour les sous-catégories
   */
  buildFlatCategoriesList() {
    this.flatCategories = [];
    
    this.categories.forEach(parent => {
      // Ajouter la catégorie parente
      this.flatCategories.push({
        id: parent.id,
        nom: parent.nom,
        display: parent.nom,
        isParent: true
      });
      
      // Ajouter les sous-catégories avec indentation
      if (parent.children && parent.children.length > 0) {
        parent.children.forEach(child => {
          this.flatCategories.push({
            id: child.id,
            nom: child.nom,
            display: `  └─ ${child.nom}`,
            isParent: false,
            parent_id: parent.id
          });
        });
      }
    });
  }

  onSearchChange() {
    this.applyFilters();
  }

  onCategoryFilterChange() {
    this.applyFilters();
  }

  applyFilters() {
    this.filteredProducts = this.products.filter(product => {
      let matches = true;

      // Filtre par recherche
     // Filtre par recherche
if (this.searchQuery.trim()) {
  const query = this.searchQuery.toLowerCase();
  const nameMatch = product.nom.toLowerCase().includes(query);
  const barcodeMatch = product.code_barre ? product.code_barre.toLowerCase().includes(query) : false;
  matches = matches && (nameMatch || barcodeMatch);
}
      // Filtre par catégorie
      if (this.selectedCategoryFilter > 0) {
        matches = matches && product.category_id === this.selectedCategoryFilter;
      }

      return matches;
    });
  }

  clearFilters() {
    this.searchQuery = '';
    this.selectedCategoryFilter = 0;
    this.filteredProducts = this.products;
  }

  // ========================================
  // MODAL PRODUIT
  // ========================================

  openCreateModal() {
    this.isEditMode = false;
    this.selectedProduct = {
      nom: '',
      prix_vente: 0,
      code_barre: '',
      description: '',
      stock_quantite: 0,
      stock_alerte: 5,
      category_id: 0
    };
    this.showProductModal = true;
  }

  openEditModal(product: Product) {
    this.isEditMode = true;
    this.selectedProduct = { ...product };
    this.showProductModal = true;
  }

  closeProductModal() {
    this.showProductModal = false;
  }

  saveProduct() {
    if (!this.selectedProduct.nom || !this.selectedProduct.prix_vente) {
      alert('Nom et prix sont requis');
      return;
    }

    const productData = {
      ...this.selectedProduct,
      category_id: this.selectedProduct.category_id || null
    };

    if (this.isEditMode) {
      // Mise à jour
      this.http.put(`${this.apiUrl}/products/${this.selectedProduct.id}`, productData)
        .subscribe({
          next: () => {
            this.loadProducts();
            this.closeProductModal();
            alert('Produit mis à jour avec succès !');
          },
          error: (error) => {
            console.error('Erreur:', error);
            alert('Erreur lors de la mise à jour');
          }
        });
    } else {
      // Création
      this.http.post(`${this.apiUrl}/products`, productData)
        .subscribe({
          next: () => {
            this.loadProducts();
            this.closeProductModal();
            alert('Produit créé avec succès !');
          },
          error: (error) => {
            console.error('Erreur:', error);
            alert('Erreur lors de la création');
          }
        });
    }
  }

  deleteProduct(product: Product) {
    if (confirm(`Voulez-vous vraiment supprimer "${product.nom}" ?`)) {
      this.http.delete(`${this.apiUrl}/products/${product.id}`)
        .subscribe({
          next: () => {
            this.loadProducts();
            alert('Produit supprimé avec succès !');
          },
          error: (error) => {
            console.error('Erreur:', error);
            alert('Erreur lors de la suppression');
          }
        });
    }
  }

  // ========================================
  // MODAL CATÉGORIES
  // ========================================

  openCategoryModal() {
    this.showCategoryModal = true;
    this.loadCategories();
    this.categoryForm = {
      nom: '',
      description: '',
      parent_id: null
    };
    this.editingCategory = null;
  }

  closeCategoryModal() {
    this.showCategoryModal = false;
    this.editingCategory = null;
    this.categoryForm = {
      nom: '',
      description: '',
      parent_id: null
    };
  }

  saveCategory() {
    if (!this.categoryForm.nom || this.categoryForm.nom.trim() === '') {
      alert('Le nom de la catégorie est requis');
      return;
    }

    const categoryData = {
      nom: this.categoryForm.nom,
      description: this.categoryForm.description || '',
      parent_id: this.categoryForm.parent_id || null
    };

    if (this.editingCategory) {
      // Mise à jour
      this.http.put(`${this.apiUrl}/categories/${this.editingCategory.id}`, categoryData)
        .subscribe({
          next: () => {
            this.loadCategories();
            this.showCategoryToastMessage('Catégorie mise à jour avec succès !');
            this.cancelCategoryEdit();
          },
          error: (error) => {
            console.error('Erreur:', error);
            alert('Erreur lors de la mise à jour');
          }
        });
    } else {
      // Création
      this.http.post(`${this.apiUrl}/categories`, categoryData)
        .subscribe({
          next: () => {
            this.loadCategories();
            this.showCategoryToastMessage('Catégorie créée avec succès !');
            this.categoryForm = {
              nom: '',
              description: '',
              parent_id: null
            };
          },
          error: (error) => {
            console.error('Erreur:', error);
            alert('Erreur lors de la création');
          }
        });
    }
  }

  editCategory(category: Category) {
    this.editingCategory = category;
    this.categoryForm = {
      nom: category.nom,
      description: category.description || '',
      parent_id: category.parent_id || null
    };
    
    // Scroll vers le haut du modal
    const modalBody = document.querySelector('.category-modal-body');
    if (modalBody) {
      modalBody.scrollTop = 0;
    }
  }

  cancelCategoryEdit() {
    this.editingCategory = null;
    this.categoryForm = {
      nom: '',
      description: '',
      parent_id: null
    };
  }

  deleteCategory(category: Category) {
    const nbProduits = category.nb_produits || 0;
    
    if (nbProduits > 0) {
      alert(`Impossible de supprimer cette catégorie car elle contient ${nbProduits} produit(s)`);
      return;
    }

    // Vérifier s'il y a des sous-catégories
    const hasChildren = category.children && category.children.length > 0;
    if (hasChildren) {
      alert('Impossible de supprimer cette catégorie car elle contient des sous-catégories');
      return;
    }

    if (confirm(`Voulez-vous vraiment supprimer la catégorie "${category.nom}" ?`)) {
      this.http.delete(`${this.apiUrl}/categories/${category.id}`)
        .subscribe({
          next: () => {
            this.loadCategories();
            this.showCategoryToastMessage('Catégorie supprimée avec succès !');
          },
          error: (error) => {
            console.error('Erreur:', error);
            alert('Erreur lors de la suppression');
          }
        });
    }
  }

  showCategoryToastMessage(message: string) {
    this.categoryToastMessage = message;
    this.showCategoryToast = true;
    
    setTimeout(() => {
      this.showCategoryToast = false;
    }, 3000);
  }

  // ========================================
  // EXPORT EXCEL
  // ========================================

  exportToExcel() {
    if (this.filteredProducts.length === 0) {
      alert('Aucun produit à exporter');
      return;
    }

    // Préparer les données pour Excel
    const data = this.filteredProducts.map((product, index) => ({
      'N°': index + 1,
      'Nom': product.nom,
      'Code-barres': product.code_barre || 'N/A',
      'Catégorie': product.category_nom || 'Sans catégorie',
      'Prix de vente (MAD)': Number(product.prix_vente).toFixed(2),
      'Stock': product.stock_quantite,
      'Seuil alerte': product.stock_alerte,
      'Description': product.description || '',
    }));

    // Créer la feuille Excel
    const worksheet = XLSX.utils.json_to_sheet(data);

    // Définir la largeur des colonnes
    worksheet['!cols'] = [
      { wch: 5 },   // N°
      { wch: 30 },  // Nom
      { wch: 18 },  // Code-barres
      { wch: 20 },  // Catégorie
      { wch: 15 },  // Prix
      { wch: 8 },   // Stock
      { wch: 12 },  // Alerte
      { wch: 40 },  // Description
    ];

    // Créer le classeur
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventaire Produits');

    // Générer le nom du fichier avec la date
    const today = new Date().toLocaleDateString('fr-FR').replace(/\//g, '-');
    const fileName = `Inventaire_Produits_${today}.xlsx`;

    // Télécharger le fichier
    XLSX.writeFile(workbook, fileName);

    // Message de confirmation
    alert(`✅ Fichier Excel exporté : ${fileName}\n📁 Vérifiez votre dossier Téléchargements`);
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
}
