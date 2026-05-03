import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { jsPDF } from 'jspdf';

interface Product {
  id: number;
  nom: string;
  prix_vente: number;
  code_barre: string;
  stock_quantite: number;
  stock_alerte: number;
  description?: string;
}

interface CartItem extends Product {
  quantite: number;
}

@Component({
  selector: 'app-pos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pos.component.html',
  styleUrls: ['./pos.component.css']
})
export class PosComponent implements OnInit {
  searchQuery: string = '';
  searchResults: Product[] = [];
  cart: CartItem[] = [];
  paymentMode: 'CASH' | 'CARD' | 'CHECK' | 'CREDIT' = 'CASH';
  amountPaid: number = 0;
  saleNotes: string = '';
  showToast: boolean = false;
  toastMessage: string = '';

  private apiUrl = 'https://datasoftware-backend-production.up.railway.app/api';
  private currentUser: any = null;

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  ngOnInit() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      this.currentUser = JSON.parse(userData);
    }
  }

  getCurrentUserName(): string {
    return this.currentUser?.nom || 'Utilisateur';
  }

  getCurrentUserInitial(): string {
    const name = this.getCurrentUserName();
    return name.charAt(0).toUpperCase();
  }

  logout() {
    if (confirm('Voulez-vous vraiment vous déconnecter ?')) {
      localStorage.removeItem('token');
      localStorage.removeItem('currentUser');
      this.router.navigate(['/login']);
    }
  }

  // ── Conversion AZERTY → QWERTY pour scanner ──────────
  convertAzertyToQwerty(input: string): string {
    const azerty: { [key: string]: string } = {
      '&': '1',
      'é': '2',
      '"': '3',
      "'": '4',
      '(': '5',
      '-': '6',
      'è': '7',
      '_': '8',
      'ç': '9',
      'à': '0',
      ')': '°',
      'ù': '*',
      'µ': '$',
      'â': '@',
      'ê': '^',
      'î': '&',
      'ô': '(',
      'û': ')',
      'ä': '"',
      'ë': '!',
      'ï': '#',
      'ö': '%',
      'ü': '+',
      'œ': '=',
      'æ': '`',
    };
    return input.split('').map(char => azerty[char] ?? char).join('');
  }

  onSearch(autoAdd: boolean = false) {
    if (!this.searchQuery || this.searchQuery.trim() === '') {
      this.searchResults = [];
      return;
    }

    // Conversion AZERTY → QWERTY pour les scanners code-barre
    const query = this.convertAzertyToQwerty(this.searchQuery.trim());

    // Mettre à jour le champ avec le vrai code converti
    this.searchQuery = query;

    this.http.get<Product[]>(`${this.apiUrl}/products/search?q=${query}`)
      .subscribe({
        next: (products) => {
          this.searchResults = products;
        },
        error: (error) => {
          console.error('Erreur de recherche:', error);
          this.showToastMessage('Erreur lors de la recherche');
          this.searchResults = [];
        }
      });
  }

  clearSearch() {
    this.searchQuery = '';
    this.searchResults = [];
  }

  addToCart(product: Product) {
    const existingItem = this.cart.find(item => item.id === product.id);

    if (existingItem) {
      if (existingItem.quantite < product.stock_quantite) {
        existingItem.quantite++;
        this.showToastMessage(`${product.nom} ajouté au panier`);
      } else {
        this.showToastMessage('Stock insuffisant !');
      }
    } else {
      if (product.stock_quantite > 0) {
        this.cart.push({
          ...product,
          quantite: 1
        });
        this.showToastMessage(`${product.nom} ajouté au panier`);
      } else {
        this.showToastMessage('Produit en rupture de stock !');
      }
    }
  }

  removeFromCart(index: number) {
    const item = this.cart[index];
    this.cart.splice(index, 1);
    this.showToastMessage(`${item.nom} retiré du panier`);
  }

  increaseQuantity(index: number) {
    const item = this.cart[index];
    if (item.quantite < item.stock_quantite) {
      item.quantite++;
    } else {
      this.showToastMessage('Stock maximum atteint !');
    }
  }

  decreaseQuantity(index: number) {
    const item = this.cart[index];
    if (item.quantite > 1) {
      item.quantite--;
    }
  }

  updateQuantity(index: number) {
    const item = this.cart[index];
    if (item.quantite < 1) {
      item.quantite = 1;
    } else if (item.quantite > item.stock_quantite) {
      item.quantite = item.stock_quantite;
      this.showToastMessage('Quantité ajustée au stock disponible');
    }
  }

  getTotalItems(): number {
    return this.cart.reduce((total, item) => total + item.quantite, 0);
  }

  getSubtotal(): number {
    return this.cart.reduce((total, item) => {
      return total + (Number(item.prix_vente) * item.quantite);
    }, 0);
  }

  getTVA(): number {
    return 0;
  }

  getTotal(): number {
    return this.getSubtotal();
  }

  selectPaymentMode(mode: 'CASH' | 'CARD' | 'CHECK' | 'CREDIT') {
    this.paymentMode = mode;
  }

  validateSale() {
    if (this.cart.length === 0) {
      this.showToastMessage('Le panier est vide !');
      return;
    }

    let finalAmountPaid = this.amountPaid;
    if (!finalAmountPaid || finalAmountPaid === 0) {
      finalAmountPaid = this.getTotal();
    }

    const remainingAmount = this.getTotal() - finalAmountPaid;

    const saleData = {
      user_id: this.currentUser?.id,
      total_ttc: this.getTotal(),
      mode_paiement: this.paymentMode,
      amount_received: finalAmountPaid,
      change_amount: remainingAmount < 0 ? Math.abs(remainingAmount) : 0,
      notes: this.saleNotes || null,
      remaining_amount: remainingAmount > 0 ? remainingAmount : 0,
      is_partial_payment: remainingAmount > 0,
      items: this.cart.map(item => ({
        product_id: item.id,
        quantite: item.quantite,
        prix_unitaire: item.prix_vente,
        subtotal: Number(item.prix_vente) * item.quantite
      }))
    };

    this.http.post(`${this.apiUrl}/sales`, saleData)
      .subscribe({
        next: (response: any) => {
          let message = 'Vente enregistrée avec succès !';
          if (remainingAmount > 0) {
            message = `Vente enregistrée ! Reste à payer : ${remainingAmount.toFixed(2)} MAD`;
          } else if (remainingAmount < 0) {
            message = `Vente validée ! Monnaie à rendre : ${Math.abs(remainingAmount).toFixed(2)} MAD`;
          }
          this.showToastMessage(message);
          this.generateTicketPDF(response);
          setTimeout(() => {
            this.resetForm();
          }, 2000);
        },
        error: (error) => {
          console.error('Erreur lors de l\'enregistrement:', error);
          this.showToastMessage('Erreur lors de l\'enregistrement de la vente');
        }
      });
  }

  resetForm() {
    this.cart = [];
    this.searchQuery = '';
    this.searchResults = [];
    this.paymentMode = 'CASH';
    this.amountPaid = 0;
    this.saleNotes = '';
  }

  showToastMessage(message: string) {
    this.toastMessage = message;
    this.showToast = true;
    setTimeout(() => {
      this.showToast = false;
    }, 3000);
  }

  generateTicketPDF(saleData: any) {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [80, 220]
    });

    let y = 8;

    // ── HEADER ─────────────────────────────────────────
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('BITSTORE', 40, y, { align: 'center' });
    y += 6;

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Magasin Informatique', 40, y, { align: 'center' });
    y += 4;
    doc.text('Tel: +212 600 000 000', 40, y, { align: 'center' });
    y += 4;
    doc.text('www.bitstore.ma', 40, y, { align: 'center' });
    y += 5;

    doc.setLineWidth(0.5);
    doc.line(5, y, 75, y);
    y += 5;

    // ── INFOS TICKET ────────────────────────────────────
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Ticket N°: ${saleData.sale_id || 'N/A'}`, 5, y);
    y += 4;

    const now = new Date();
    const dateStr = now.toLocaleDateString('fr-FR');
    const timeStr = now.toLocaleTimeString('fr-FR');
    doc.text(`Date: ${dateStr}`, 5, y);
    y += 4;
    doc.text(`Heure: ${timeStr}`, 5, y);
    y += 4;
    doc.text(`Caissier: ${this.getCurrentUserName()}`, 5, y);
    y += 5;

    doc.setLineWidth(0.5);
    doc.line(5, y, 75, y);
    y += 5;

    // ── ARTICLES ────────────────────────────────────────
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('ARTICLES', 40, y, { align: 'center' });
    y += 5;

    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text('Article', 5, y);
    doc.text('Qté', 48, y, { align: 'center' });
    doc.text('Prix', 58, y);
    doc.text('Total', 75, y, { align: 'right' });
    y += 3;

    doc.setLineWidth(0.2);
    doc.line(5, y, 75, y);
    y += 4;

    doc.setFont('helvetica', 'normal');
    this.cart.forEach((item) => {
      const productName = item.nom.length > 22
        ? item.nom.substring(0, 22) + '...'
        : item.nom;

      doc.text(productName, 5, y);
      doc.text(item.quantite.toString(), 48, y, { align: 'center' });
      doc.text(`${Number(item.prix_vente).toFixed(2)}`, 58, y);
      doc.text(
        `${(Number(item.prix_vente) * item.quantite).toFixed(2)}`,
        75, y, { align: 'right' }
      );
      y += 5;

      if (y > 190) {
        doc.addPage();
        y = 10;
      }
    });

    y += 2;

    // ── TOTAUX ──────────────────────────────────────────
    doc.setLineWidth(0.5);
    doc.line(5, y, 75, y);
    y += 5;

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Sous-total:', 5, y);
    doc.text(
      `${Number(this.getSubtotal()).toFixed(2)} MAD`,
      75, y, { align: 'right' }
    );
    y += 5;

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('TOTAL:', 5, y);
    doc.text(
      `${Number(this.getTotal()).toFixed(2)} MAD`,
      75, y, { align: 'right' }
    );
    y += 6;

    // ── PAIEMENT ────────────────────────────────────────
    doc.setLineWidth(0.3);
    doc.line(5, y, 75, y);
    y += 5;

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    const paymentLabel = this.getPaymentLabel(this.paymentMode);
    doc.text(`Mode de paiement: ${paymentLabel}`, 5, y);
    y += 4;

    if (saleData.amount_received) {
      doc.text(
        `Montant reçu: ${Number(saleData.amount_received).toFixed(2)} MAD`,
        5, y
      );
      y += 4;
    }

    if (saleData.change_amount && saleData.change_amount > 0) {
      doc.setFont('helvetica', 'bold');
      doc.text(
        `Monnaie rendue: ${Number(saleData.change_amount).toFixed(2)} MAD`,
        5, y
      );
      y += 4;
      doc.setFont('helvetica', 'normal');
    }

    if (saleData.remaining_amount && saleData.remaining_amount > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(220, 38, 38);
      doc.text(
        `Reste à payer: ${Number(saleData.remaining_amount).toFixed(2)} MAD`,
        5, y
      );
      y += 4;
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
    }

    if (saleData.notes) {
      y += 2;
      doc.setFontSize(8);
      doc.text(`Note: ${saleData.notes}`, 5, y);
      y += 5;
    }

    y += 3;

    // ── FOOTER ──────────────────────────────────────────
    doc.setLineWidth(0.5);
    doc.line(5, y, 75, y);
    y += 6;

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Merci pour votre achat !', 40, y, { align: 'center' });
    y += 5;

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.text('À bientôt chez Bitstore !', 40, y, { align: 'center' });
    y += 4;
    doc.text('www.bitstore.ma', 40, y, { align: 'center' });
    y += 5;

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.text(`Ticket #${saleData.sale_id}`, 40, y, { align: 'center' });

    // ── IMPRESSION ──────────────────────────────────────
    const fileName = `Ticket_Bitstore_${saleData.sale_id}_${dateStr.replace(/\//g, '-')}.pdf`;
    doc.save(fileName);

    setTimeout(() => {
      doc.autoPrint();
      window.open(doc.output('bloburl'), '_blank');
    }, 500);
  }

  getPaymentLabel(mode: string): string {
    const labels: { [key: string]: string } = {
      'CASH': 'Espèces',
      'CARD': 'Carte bancaire',
      'CHECK': 'Chèque',
      'CREDIT': 'Crédit / Paiement différé'
    };
    return labels[mode] || mode;
  }
}
