import { Component, OnInit, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

interface Stats {
  ca_jour: number;
  nb_ventes: number;
  total_produits: number;
  nb_alertes: number;
}

interface TopProduct {
  id: number;
  nom: string;
  quantite_vendue: number;
  total_ventes: number;
}

interface LowStockProduct {
  id: number;
  nom: string;
  stock_quantite: number;
  stock_alerte: number;
}

interface SalesChartData {
  date: string;
  nb_ventes: number;
  ca: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css']
})
export class DashboardComponent implements OnInit, AfterViewInit {
  
  @ViewChild('salesChart') salesChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('productsChart') productsChartRef!: ElementRef<HTMLCanvasElement>;
  
  stats: Stats = {
    ca_jour: 0,
    nb_ventes: 0,
    total_produits: 0,
    nb_alertes: 0
  };
  
  topProducts: TopProduct[] = [];
  lowStockProducts: LowStockProduct[] = [];
  salesChartData: SalesChartData[] = [];
  
  userName: string = '';
  userRole: string = '';
  
  salesChart: any;
  productsChart: any;
  
  isSidebarCollapsed: boolean = false;

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  ngOnInit() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      const user = JSON.parse(userData);
      this.userName = user.nom;
      this.userRole = user.role;
    } else {
      this.router.navigate(['/login']);
      return;
    }

    this.loadStats();
    this.loadTopProducts();
    this.loadLowStock();
    this.loadSalesChart();
  }

  ngAfterViewInit() {}

  loadStats() {
    this.http.get<Stats>('https://datasoftware-backend-production.up.railway.app/api/dashboard/stats')
      .subscribe({
        next: (stats) => { this.stats = stats; },
        error: (error) => { console.error('Erreur stats:', error); }
      });
  }

  loadTopProducts() {
    this.http.get<TopProduct[]>('https://datasoftware-backend-production.up.railway.app/api/dashboard/top-products')
      .subscribe({
        next: (products) => {
          this.topProducts = products;
          this.createProductsChart();
        },
        error: (error) => { console.error('Erreur top produits:', error); }
      });
  }

  loadLowStock() {
    this.http.get<LowStockProduct[]>('https://datasoftware-backend-production.up.railway.app/api/dashboard/low-stock')
      .subscribe({
        next: (products) => { this.lowStockProducts = products; },
        error: (error) => { console.error('Erreur stocks faibles:', error); }
      });
  }

  loadSalesChart() {
    this.http.get<SalesChartData[]>('https://datasoftware-backend-production.up.railway.app/api/dashboard/sales-chart')
      .subscribe({
        next: (data) => {
          this.salesChartData = data;
          this.createSalesChart();
        },
        error: (error) => { console.error('Erreur graphique ventes:', error); }
      });
  }

  createSalesChart() {
    if (!this.salesChartRef) {
      setTimeout(() => this.createSalesChart(), 100);
      return;
    }

    const ctx = this.salesChartRef.nativeElement.getContext('2d');
    if (!ctx) return;

    if (this.salesChart) { this.salesChart.destroy(); }

    const labels = this.salesChartData.map(d => {
      const date = new Date(d.date);
      return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
    });

    const revenues = this.salesChartData.map(d => this.toNumber(d.ca));
    const salesCount = this.salesChartData.map(d => d.nb_ventes);

    this.salesChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Chiffre d\'affaires (MAD)',
            data: revenues,
            borderColor: '#667eea',
            backgroundColor: 'rgba(102, 126, 234, 0.1)',
            borderWidth: 3,
            fill: true,
            tension: 0.4,
            pointRadius: 6,
            pointHoverRadius: 8,
            pointBackgroundColor: '#667eea',
            pointBorderColor: '#fff',
            pointBorderWidth: 2
          },
          {
            label: 'Nombre de ventes',
            data: salesCount,
            borderColor: '#38ef7d',
            backgroundColor: 'rgba(56, 239, 125, 0.1)',
            borderWidth: 3,
            fill: true,
            tension: 0.4,
            pointRadius: 6,
            pointHoverRadius: 8,
            pointBackgroundColor: '#38ef7d',
            pointBorderColor: '#fff',
            pointBorderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
            labels: {
              font: { size: 14, weight: 'bold' },
              padding: 15,
              usePointStyle: true
            }
          },
          tooltip: {
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            padding: 12,
            titleFont: { size: 14, weight: 'bold' },
            bodyFont: { size: 13 },
            cornerRadius: 8
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(0, 0, 0, 0.05)' },
            ticks: { font: { size: 12 } }
          },
          x: {
            grid: { display: false },
            ticks: { font: { size: 12 } }
          }
        }
      }
    });
  }

  createProductsChart() {
    if (!this.productsChartRef) {
      setTimeout(() => this.createProductsChart(), 100);
      return;
    }

    const ctx = this.productsChartRef.nativeElement.getContext('2d');
    if (!ctx) return;

    if (this.productsChart) { this.productsChart.destroy(); }

    const labels = this.topProducts.map(p => p.nom);
    const quantities = this.topProducts.map(p => p.quantite_vendue);

    this.productsChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Quantité vendue',
          data: quantities,
          backgroundColor: [
            'rgba(102, 126, 234, 0.8)',
            'rgba(56, 239, 125, 0.8)',
            'rgba(240, 147, 251, 0.8)',
            'rgba(254, 202, 87, 0.8)',
            'rgba(255, 107, 107, 0.8)'
          ],
          borderColor: ['#667eea', '#38ef7d', '#f093fb', '#feca57', '#ff6b6b'],
          borderWidth: 2,
          borderRadius: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            padding: 12,
            cornerRadius: 8
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(0, 0, 0, 0.05)' }
          },
          x: { grid: { display: false } }
        }
      }
    });
  }

  toNumber(value: any): number {
    return parseFloat(value) || 0;
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  // Navigation
  goToDashboard() { this.router.navigate(['/dashboard']); }
  goToPOS() { this.router.navigate(['/pos']); }
  goToProducts() { this.router.navigate(['/products']); }
  goToHistory() { this.router.navigate(['/history']); }
  goToCategories() { this.router.navigate(['/categories']); }
  goToUsers() { this.router.navigate(['/users']); }
  goToClients() { this.router.navigate(['/clients']); }
  goToFournisseurs() { this.router.navigate(['/fournisseurs']); }
  goToDevis() { this.router.navigate(['/devis']); }

  logout() {
    if (confirm('Voulez-vous vraiment vous déconnecter ?')) {
      localStorage.removeItem('token');
      localStorage.removeItem('currentUser');
      this.router.navigate(['/login']);
    }
  }
}
