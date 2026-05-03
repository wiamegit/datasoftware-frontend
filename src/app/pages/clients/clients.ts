import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ClientsService } from '../../services/clients';

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './clients.html',
  styleUrl: './clients.css'
})
export class ClientsComponent implements OnInit {

  clients: any[] = [];
  filteredClients: any[] = [];
  searchTerm = '';
  showModal = false;
  editMode = false;
  selectedId: number | null = null;
  userName = '';

  form = {
    nom: '', telephone: '', email: '', adresse: '', ice: ''
  };

  constructor(
    private clientsService: ClientsService,
    private router: Router
  ) {}

  ngOnInit() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      this.userName = JSON.parse(userData).nom;
    }
    this.loadClients();
  }

  loadClients() {
    this.clientsService.getAll().subscribe({
      next: (data) => {
        this.clients = data;
        this.filteredClients = data;
      }
    });
  }

  filterClients() {
    const term = this.searchTerm.toLowerCase();
    this.filteredClients = this.clients.filter(c =>
      c.nom.toLowerCase().includes(term) ||
      (c.telephone && c.telephone.includes(term)) ||
      (c.email && c.email.toLowerCase().includes(term))
    );
  }

  clearSearch() {
    this.searchTerm = '';
    this.filteredClients = this.clients;
  }

  openModal(client?: any) {
    if (client) {
      this.editMode = true;
      this.selectedId = client.id;
      this.form = {
        nom: client.nom,
        telephone: client.telephone || '',
        email: client.email || '',
        adresse: client.adresse || '',
        ice: client.ice || ''
      };
    } else {
      this.editMode = false;
      this.selectedId = null;
      this.form = { nom: '', telephone: '', email: '', adresse: '', ice: '' };
    }
    this.showModal = true;
  }

  closeModal() { this.showModal = false; }

  saveClient() {
    if (!this.form.nom.trim()) { alert('Le nom est obligatoire'); return; }
    if (this.editMode && this.selectedId) {
      this.clientsService.update(this.selectedId, this.form).subscribe({
        next: () => { this.loadClients(); this.closeModal(); }
      });
    } else {
      this.clientsService.create(this.form).subscribe({
        next: () => { this.loadClients(); this.closeModal(); }
      });
    }
  }

  deleteClient(id: number) {
    if (confirm('Supprimer ce client ?')) {
      this.clientsService.delete(id).subscribe({
        next: () => this.loadClients()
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
