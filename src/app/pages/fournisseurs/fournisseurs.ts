import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FournisseursService } from '../../services/fournisseurs';

@Component({
  selector: 'app-fournisseurs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './fournisseurs.html',
  styleUrl: './fournisseurs.css'
})
export class FournisseursComponent implements OnInit {

  fournisseurs: any[] = [];
  filteredFournisseurs: any[] = [];
  searchTerm = '';
  showModal = false;
  editMode = false;
  selectedId: number | null = null;
  userName = '';

  form = {
    nom: '', telephone: '', email: '', adresse: '', ice: ''
  };

  constructor(
    private fournisseursService: FournisseursService,
    private router: Router
  ) {}

  ngOnInit() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      this.userName = JSON.parse(userData).nom;
    }
    this.loadFournisseurs();
  }

  loadFournisseurs() {
    this.fournisseursService.getAll().subscribe({
      next: (data) => {
        this.fournisseurs = data;
        this.filteredFournisseurs = data;
      }
    });
  }

  filterFournisseurs() {
    const term = this.searchTerm.toLowerCase();
    this.filteredFournisseurs = this.fournisseurs.filter(f =>
      f.nom.toLowerCase().includes(term) ||
      (f.telephone && f.telephone.includes(term)) ||
      (f.email && f.email.toLowerCase().includes(term))
    );
  }

  clearSearch() {
    this.searchTerm = '';
    this.filteredFournisseurs = this.fournisseurs;
  }

  openModal(fournisseur?: any) {
    if (fournisseur) {
      this.editMode = true;
      this.selectedId = fournisseur.id;
      this.form = {
        nom: fournisseur.nom,
        telephone: fournisseur.telephone || '',
        email: fournisseur.email || '',
        adresse: fournisseur.adresse || '',
        ice: fournisseur.ice || ''
      };
    } else {
      this.editMode = false;
      this.selectedId = null;
      this.form = { nom: '', telephone: '', email: '', adresse: '', ice: '' };
    }
    this.showModal = true;
  }

  closeModal() { this.showModal = false; }

  saveFournisseur() {
    if (!this.form.nom.trim()) { alert('Le nom est obligatoire'); return; }
    if (this.editMode && this.selectedId) {
      this.fournisseursService.update(this.selectedId, this.form).subscribe({
        next: () => { this.loadFournisseurs(); this.closeModal(); }
      });
    } else {
      this.fournisseursService.create(this.form).subscribe({
        next: () => { this.loadFournisseurs(); this.closeModal(); }
      });
    }
  }

  deleteFournisseur(id: number) {
    if (confirm('Supprimer ce fournisseur ?')) {
      this.fournisseursService.delete(id).subscribe({
        next: () => this.loadFournisseurs()
      });
    }
  }

  goToDashboard() { this.router.navigate(['/dashboard']); }
  goToPOS() { this.router.navigate(['/pos']); }
  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('currentUser');
    this.router.navigate(['/login']);
  }
}
