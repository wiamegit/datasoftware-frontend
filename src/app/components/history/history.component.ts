import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import * as XLSX from 'xlsx';

interface Sale {
  id: number;
  user_id: number;
  nom?: string;
  total_ttc: number;
  mode_paiement: string;
  amount_received: number;
  change_amount: number;
  date_vente: string;
}

interface SaleItem {
  id: number;
  sale_id: number;
  product_id: number;
  nom: string;
  quantite: number;
  prix_unitaire: number;
  subtotal: number;
}

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './history.component.html',
  styleUrls: ['./history.component.css']
})
export class HistoryComponent implements OnInit {
  sales: Sale[] = [];
  filteredSales: Sale[] = [];
  
  // Filtres
  filterDate: string = '';
  filterCashier: string = '';
  filterPayment: string = '';
  
  // Modal
  showModal: boolean = false;
  selectedSale: Sale | null = null;
  saleItems: SaleItem[] = [];

  private apiUrl = 'https://datasoftware-backend-production.up.railway.app/api';

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  ngOnInit() {
    this.loadSales();
  }

  // ===================================
  // CHARGEMENT DES DONNÉES
  // ===================================

  loadSales() {
    this.http.get<Sale[]>(`${this.apiUrl}/sales`)
      .subscribe({
        next: (sales) => {
          this.sales = sales;
          this.filteredSales = sales;
        },
        error: (error) => {
          console.error('Erreur lors du chargement des ventes:', error);
        }
      });
  }

  // ===================================
  // FILTRES
  // ===================================

  applyFilters() {
    this.filteredSales = this.sales.filter(sale => {
      let matches = true;

      // Filtre par date
      if (this.filterDate) {
        const saleDate = new Date(sale.date_vente).toISOString().split('T')[0];
        matches = matches && saleDate === this.filterDate;
      }

      // Filtre par caissier
      if (this.filterCashier) {
        const cashierName = sale.nom?.toLowerCase() || '';
        matches = matches && cashierName.includes(this.filterCashier.toLowerCase());
      }

      // Filtre par mode de paiement
      if (this.filterPayment) {
        matches = matches && sale.mode_paiement === this.filterPayment;
      }

      return matches;
    });
  }

  clearFilters() {
    this.filterDate = '';
    this.filterCashier = '';
    this.filterPayment = '';
    this.filteredSales = this.sales;
  }

  // ===================================
  // EXPORT EXCEL
  // ===================================

  /**
   * Exporte l'historique des ventes en Excel
   */
  exportToExcel() {
    if (this.filteredSales.length === 0) {
      alert('Aucune vente à exporter');
      return;
    }

    // Préparer les données pour Excel
    const data = this.filteredSales.map((sale, index) => ({
      'N°': index + 1,
      'Ticket': sale.id,
      'Date': new Date(sale.date_vente).toLocaleDateString('fr-FR'),
      'Heure': new Date(sale.date_vente).toLocaleTimeString('fr-FR'),
      'Caissier': sale.nom || 'N/A',
      'Total (MAD)': Number(sale.total_ttc).toFixed(2),
      'Mode de paiement': this.getPaymentLabel(sale.mode_paiement),
    }));

    // Créer la feuille Excel
    const worksheet = XLSX.utils.json_to_sheet(data);

    // Définir la largeur des colonnes
    worksheet['!cols'] = [
      { wch: 5 },   // N°
      { wch: 10 },  // Ticket
      { wch: 12 },  // Date
      { wch: 10 },  // Heure
      { wch: 20 },  // Caissier
      { wch: 12 },  // Total
      { wch: 18 },  // Mode de paiement
    ];

    // Créer le classeur
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Historique des ventes');

    // Générer le nom du fichier avec la date
    const today = new Date().toLocaleDateString('fr-FR').replace(/\//g, '-');
    const fileName = `Historique_Ventes_${today}.xlsx`;

    // Télécharger le fichier
    XLSX.writeFile(workbook, fileName);

    // Message de confirmation
    alert(`✅ Fichier Excel exporté : ${fileName}\n📁 Vérifiez votre dossier Téléchargements`);
  }

  // ===================================
  // STATISTIQUES
  // ===================================

  getTotalAmount(): number {
    return this.filteredSales.reduce((total, sale) => total + Number(sale.total_ttc), 0);
  }

  getCashCount(): number {
    return this.filteredSales.filter(sale => sale.mode_paiement === 'CASH').length;
  }

  getCardCount(): number {
    return this.filteredSales.filter(sale => sale.mode_paiement === 'CARD').length;
  }

  // ===================================
  // AFFICHAGE
  // ===================================

  getPaymentLabel(mode: string): string {
    const labels: { [key: string]: string } = {
      'CASH': 'Espèces',
      'CARD': 'Carte',
      'CHECK': 'Chèque',
      'CREDIT': 'Crédit'
    };
    return labels[mode] || mode;
  }

  getPaymentClass(mode: string): string {
    const classes: { [key: string]: string } = {
      'CASH': 'cash',
      'CARD': 'card',
      'CHECK': 'check',
      'CREDIT': 'credit'
    };
    return classes[mode] || '';
  }

  // ===================================
  // MODAL DÉTAILS
  // ===================================

  viewDetails(sale: Sale) {
    this.selectedSale = sale;
    this.showModal = true;
    
    // Charger les articles de la vente
    this.http.get<SaleItem[]>(`${this.apiUrl}/sales/${sale.id}`)
      .subscribe({
        next: (items) => {
          this.saleItems = items;
        },
        error: (error) => {
          console.error('Erreur lors du chargement des articles:', error);
          this.saleItems = [];
        }
      });
  }

  closeModal() {
    this.showModal = false;
    this.selectedSale = null;
    this.saleItems = [];
  }

  // ===================================
  // NAVIGATION
  // ===================================

  logout() {
    if (confirm('Voulez-vous vraiment vous déconnecter ?')) {
      localStorage.removeItem('token');
      localStorage.removeItem('currentUser');
      this.router.navigate(['/login']);
    }
  }
}
