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

  // ── Recherche ──────────────────────────────────
  searchQuery: string = '';
  searchResults: Product[] = [];

  // ── Panier ─────────────────────────────────────
  cart: CartItem[] = [];
  cartDrawerOpen: boolean = false;
  cartStep: 'cart' | 'payment' = 'cart';

  // ── Paiement ───────────────────────────────────
  paymentMode: 'CASH' | 'CARD' | 'CHECK' | 'CREDIT' = 'CASH';
  amountPaid: number = 0;
  saleNotes: string = '';

  // ── Toast ──────────────────────────────────────
  showToast: boolean = false;
  toastMessage: string = '';
  toastType: 'success' | 'error' = 'success';

  private apiUrl = 'https://datasoftware-backend-production.up.railway.app/api';
  private currentUser: any = null;

  constructor(private http: HttpClient, private router: Router) {}

  ngOnInit() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      this.currentUser = JSON.parse(userData);
    }
  }

  // ── Utilisateur ────────────────────────────────
  getCurrentUserName(): string {
    return this.currentUser?.nom || 'Utilisateur';
  }

  getCurrentUserInitial(): string {
    return this.getCurrentUserName().charAt(0).toUpperCase();
  }

  logout() {
    if (confirm('Voulez-vous vraiment vous déconnecter ?')) {
      localStorage.removeItem('token');
      localStorage.removeItem('currentUser');
      this.router.navigate(['/login']);
    }
  }

  // ── Conversion AZERTY → QWERTY pour scanner ────
  convertAzertyToQwerty(input: string): string {
    const azerty: { [key: string]: string } = {
      '&': '1', 'é': '2', '"': '3', "'": '4', '(': '5',
      '-': '6', 'è': '7', '_': '8', 'ç': '9', 'à': '0',
    };
    return input.split('').map(char => azerty[char] ?? char).join('');
  }

  // ── Recherche produits ─────────────────────────
  onSearch(autoAdd: boolean = false) {
    if (!this.searchQuery || this.searchQuery.trim() === '') {
      this.searchResults = [];
      return;
    }
    const query = this.convertAzertyToQwerty(this.searchQuery.trim());
    this.searchQuery = query;

    this.http.get<Product[]>(`${this.apiUrl}/products/search?q=${query}`)
      .subscribe({
        next: (products) => {
          this.searchResults = products;
        },
        error: () => {
          this.showToastMessage('Erreur lors de la recherche', 'error');
          this.searchResults = [];
        }
      });
  }

  clearSearch() {
    this.searchQuery = '';
    this.searchResults = [];
  }

  // ── Gestion du drawer panier ───────────────────
  openCartDrawer() {
    this.cartStep = 'cart';
    this.cartDrawerOpen = true;
    document.body.style.overflow = 'hidden';
  }

  closeCartDrawer() {
    this.cartDrawerOpen = false;
    document.body.style.overflow = '';
  }

  goToPayment() {
    if (this.cart.length === 0) {
      this.showToastMessage('Le panier est vide !', 'error');
      return;
    }
    this.cartStep = 'payment';
  }

  goBackToCart() {
    this.cartStep = 'cart';
  }

  // ── Gestion du panier ──────────────────────────
  addToCart(product: Product) {
    const existingItem = this.cart.find(item => item.id === product.id);

    if (existingItem) {
      if (existingItem.quantite < product.stock_quantite) {
        existingItem.quantite++;
        this.showToastMessage(`${product.nom} — quantité mise à jour`);
      } else {
        this.showToastMessage('Stock maximum atteint !', 'error');
      }
    } else {
      if (product.stock_quantite > 0) {
        this.cart.push({ ...product, quantite: 1 });
        this.showToastMessage(`${product.nom} ajouté au panier ✓`);
      } else {
        this.showToastMessage('Produit en rupture de stock !', 'error');
      }
    }
  }

  removeFromCart(index: number) {
    const item = this.cart[index];
    this.cart.splice(index, 1);
    this.showToastMessage(`${item.nom} retiré du panier`);
    if (this.cart.length === 0) {
      this.cartStep = 'cart';
    }
  }

  increaseQuantity(index: number) {
    const item = this.cart[index];
    if (item.quantite < item.stock_quantite) {
      item.quantite++;
    } else {
      this.showToastMessage('Stock maximum atteint !', 'error');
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
    if (item.quantite < 1) item.quantite = 1;
    else if (item.quantite > item.stock_quantite) {
      item.quantite = item.stock_quantite;
      this.showToastMessage('Quantité ajustée au stock disponible', 'error');
    }
  }

  clearCart() {
    if (confirm('Vider le panier entièrement ?')) {
      this.cart = [];
      this.cartStep = 'cart';
      this.showToastMessage('Panier vidé');
    }
  }

  // ── Calculs ────────────────────────────────────
  getTotalItems(): number {
    return this.cart.reduce((total, item) => total + item.quantite, 0);
  }

  getSubtotal(): number {
    return this.cart.reduce((total, item) =>
      total + (Number(item.prix_vente) * item.quantite), 0);
  }

  getTotal(): number {
    return this.getSubtotal();
  }

  // ── Paiement ───────────────────────────────────
  selectPaymentMode(mode: 'CASH' | 'CARD' | 'CHECK' | 'CREDIT') {
    this.paymentMode = mode;
  }

  validateSale() {
    if (this.cart.length === 0) {
      this.showToastMessage('Le panier est vide !', 'error');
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

    this.http.post(`${this.apiUrl}/sales`, saleData).subscribe({
      next: (response: any) => {
        let message = 'Vente enregistrée avec succès !';
        if (remainingAmount > 0) {
          message = `Vente enregistrée ! Reste : ${remainingAmount.toFixed(2)} MAD`;
        } else if (remainingAmount < 0) {
          message = `Monnaie à rendre : ${Math.abs(remainingAmount).toFixed(2)} MAD`;
        }
        this.showToastMessage(message);
        this.generateTicketPDF(response);
        setTimeout(() => {
          this.resetForm();
          this.closeCartDrawer();
        }, 1500);
      },
      error: () => {
        this.showToastMessage('Erreur lors de l\'enregistrement', 'error');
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
    this.cartStep = 'cart';
  }

  // ── Toast ──────────────────────────────────────
  showToastMessage(message: string, type: 'success' | 'error' = 'success') {
    this.toastMessage = message;
    this.toastType = type;
    this.showToast = true;
    setTimeout(() => { this.showToast = false; }, 3000);
  }

  // ── Génération ticket PDF ──────────────────────
  generateTicketPDF(saleData: any) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 240] });
    let y = 8;

    // ── HEADER ──────────────────────────────────
    doc.setFontSize(18); doc.setFont('helvetica', 'bold');
    doc.text('BITSTORE', 40, y, { align: 'center' }); y += 6;
    doc.setFontSize(9); doc.setFont('helvetica', 'normal');
    doc.text('Magasin Informatique', 40, y, { align: 'center' }); y += 4;
    doc.text('Tel: +212 600 000 000', 40, y, { align: 'center' }); y += 4;
    doc.text('www.bitstore.ma', 40, y, { align: 'center' }); y += 5;
    doc.setLineWidth(0.5); doc.line(5, y, 75, y); y += 5;

    // ── INFOS TICKET ────────────────────────────
    doc.setFontSize(9);
    doc.text(`Ticket N°: ${saleData.sale_id || 'N/A'}`, 5, y); y += 4;
    const now = new Date();
    doc.text(`Date: ${now.toLocaleDateString('fr-FR')}`, 5, y); y += 4;
    doc.text(`Heure: ${now.toLocaleTimeString('fr-FR')}`, 5, y); y += 4;
    doc.text(`Caissier: ${this.getCurrentUserName()}`, 5, y); y += 5;
    doc.line(5, y, 75, y); y += 5;

    // ── EN-TÊTES COLONNES ───────────────────────
    // Colonnes : Article(5-38) | Qté(40-46) | PU(48-60) | Total(62-75)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
    doc.text('Article',  5,  y);
    doc.text('Qté',     42,  y, { align: 'center' });
    doc.text('P.U',     55,  y, { align: 'center' });
    doc.text('Total',   75,  y, { align: 'right' });
    y += 3;
    doc.setLineWidth(0.2); doc.line(5, y, 75, y); y += 4;

    // ── ARTICLES ────────────────────────────────
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
    this.cart.forEach(item => {
      // Nom tronqué à 18 chars pour laisser place aux colonnes
      const name = item.nom.length > 18 ? item.nom.substring(0, 17) + '.' : item.nom;
      const pu    = Number(item.prix_vente).toFixed(2);
      const total = (Number(item.prix_vente) * item.quantite).toFixed(2);

      doc.text(name,                    5,  y);
      doc.text(item.quantite.toString(),42,  y, { align: 'center' });
      doc.text(pu,                      57,  y, { align: 'right' });
      doc.text(total,                   75,  y, { align: 'right' });
      y += 5;
      if (y > 210) { doc.addPage(); y = 10; }
    });

    // ── TOTAL ────────────────────────────────────
    y += 2; doc.setLineWidth(0.5); doc.line(5, y, 75, y); y += 5;
    doc.setFontSize(11); doc.setFont('helvetica', 'bold');
    doc.text('TOTAL:', 5, y);
    doc.text(`${this.getTotal().toFixed(2)} MAD`, 75, y, { align: 'right' });
    y += 6;

    // ── PAIEMENT ─────────────────────────────────
    doc.setLineWidth(0.3); doc.line(5, y, 75, y); y += 5;
    doc.setFontSize(9); doc.setFont('helvetica', 'normal');
    doc.text(`Mode de paiement: ${this.getPaymentLabel(this.paymentMode)}`, 5, y); y += 5;

    // Montant reçu
    const received = saleData.amount_received || this.getTotal();
    doc.text(`Montant reçu: ${Number(received).toFixed(2)} MAD`, 5, y); y += 5;

    // Monnaie à rendre (si espèces et montant > total)
    const changeAmount = saleData.change_amount || 0;
    if (changeAmount > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(`Monnaie rendue: ${Number(changeAmount).toFixed(2)} MAD`, 5, y); y += 5;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    }

    // Reste à payer (paiement partiel / crédit)
    const remainingAmount = saleData.remaining_amount || 0;
    if (remainingAmount > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(220, 38, 38);
      doc.text(`Reste à payer: ${Number(remainingAmount).toFixed(2)} MAD`, 5, y); y += 5;
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
    }

    // Notes
    if (saleData.notes) {
      y += 2;
      doc.setFontSize(8);
      const noteLines = doc.splitTextToSize(`Note: ${saleData.notes}`, 68);
      doc.text(noteLines, 5, y);
      y += noteLines.length * 4 + 2;
    }

    // ── FOOTER ───────────────────────────────────
    y += 3; doc.setLineWidth(0.5); doc.line(5, y, 75, y); y += 6;
    doc.setFontSize(10); doc.setFont('helvetica', 'bold');
    doc.text('Merci pour votre achat !', 40, y, { align: 'center' }); y += 5;
    doc.setFont('helvetica', 'italic'); doc.setFontSize(8);
    doc.text('À bientôt chez Bitstore !', 40, y, { align: 'center' }); y += 4;
    doc.text('www.bitstore.ma', 40, y, { align: 'center' }); y += 4;
    doc.setFontSize(7); doc.setFont('helvetica', 'normal');
    doc.text(`Ticket #${saleData.sale_id}`, 40, y, { align: 'center' });

    // ── SAVE & PRINT ─────────────────────────────
    const dateStr = now.toLocaleDateString('fr-FR').replace(/\//g, '-');
    doc.save(`Ticket_Bitstore_${saleData.sale_id}_${dateStr}.pdf`);
    setTimeout(() => { window.open(doc.output('bloburl'), '_blank'); }, 500);
  }

  getPaymentLabel(mode: string): string {
    const labels: { [key: string]: string } = {
      'CASH': 'Espèces', 'CARD': 'Carte bancaire',
      'CHECK': 'Chèque', 'CREDIT': 'Crédit'
    };
    return labels[mode] || mode;
  }
}