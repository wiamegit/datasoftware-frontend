import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DevisService } from '../../services/devis';
import { ClientsService } from '../../services/clients';
import jsPDF from 'jspdf';

@Component({
  selector: 'app-devis',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './devis.html',
  styleUrl: './devis.css'
})
export class DevisComponent implements OnInit {

  devisList: any[] = [];
  clients: any[] = [];
  showModal = false;
  userName = '';

  form: any = {
    client_id: null,
    client_nom: '',
    client_adresse: '',
    client_ice: '',
    commercial: 'Yassine',
    mode_reglement: 'Chèque',
    echeance: '',
    tva: 20,
    notes: '',
    items: [
      { code_article: '', designation: '', quantite: 1, prix_unitaire: 0, montant_ht: 0 }
    ]
  };

  constructor(
    private devisService: DevisService,
    private clientsService: ClientsService,
    private router: Router
  ) {}

  ngOnInit() {
    const userData = localStorage.getItem('currentUser');
    if (userData) this.userName = JSON.parse(userData).nom;
    this.loadDevis();
    this.loadClients();
  }

  loadDevis() {
    this.devisService.getAll().subscribe({
      next: (data) => this.devisList = data
    });
  }

  loadClients() {
    this.clientsService.getAll().subscribe({
      next: (data) => this.clients = data
    });
  }

  onClientChange() {
    const client = this.clients.find(c => c.id == this.form.client_id);
    if (client) {
      this.form.client_nom = client.nom;
      this.form.client_adresse = client.adresse || '';
      this.form.client_ice = client.ice || '';
    }
  }

  addItem() {
    this.form.items.push({
      code_article: '', designation: '', quantite: 1, prix_unitaire: 0, montant_ht: 0
    });
  }

  removeItem(index: number) {
    if (this.form.items.length > 1) {
      this.form.items.splice(index, 1);
    }
  }

  updateItem(index: number) {
    const item = this.form.items[index];
    item.montant_ht = item.quantite * item.prix_unitaire;
  }

  getTotalHT(): number {
    return this.form.items.reduce((sum: number, item: any) =>
      sum + (item.quantite * item.prix_unitaire), 0
    );
  }

  getTotalTVA(): number {
    return this.getTotalHT() * (this.form.tva / 100);
  }

  getTotalTTC(): number {
    return this.getTotalHT() + this.getTotalTVA();
  }

  openModal() { this.showModal = true; }
  closeModal() { this.showModal = false; }

  saveDevis() {
    if (!this.form.client_nom.trim()) {
      alert('Le nom du client est obligatoire');
      return;
    }
    if (this.form.items.length === 0) {
      alert('Ajoutez au moins un article');
      return;
    }
    this.devisService.create(this.form).subscribe({
      next: (devis: any) => {
        this.loadDevis();
        this.closeModal();
        this.generatePDF(devis);
        this.resetForm();
      },
      error: (err: any) => console.error('Erreur création devis:', err)
    });
  }

  resetForm() {
    this.form = {
      client_id: null,
      client_nom: '',
      client_adresse: '',
      client_ice: '',
      commercial: 'Yassine',
      mode_reglement: 'Chèque',
      echeance: '',
      tva: 20,
      notes: '',
      items: [
        { code_article: '', designation: '', quantite: 1, prix_unitaire: 0, montant_ht: 0 }
      ]
    };
  }

  deleteDevis(id: number) {
    if (confirm('Supprimer ce devis ?')) {
      this.devisService.delete(id).subscribe({
        next: () => this.loadDevis(),
        error: (err: any) => console.error('Erreur suppression:', err)
      });
    }
  }

  updateStatut(id: number, statut: string) {
    this.devisService.updateStatut(id, statut).subscribe({
      next: () => this.loadDevis(),
      error: (err: any) => console.error('Erreur statut:', err)
    });
  }

  // ===== TÉLÉCHARGER PDF DEPUIS LA LISTE =====
  downloadPDF(devis: any) {
    this.devisService.getById(devis.id).subscribe({
      next: (devisComplet: any) => {
        this.generatePDF(devisComplet);
      },
      error: (err: any) => console.error('Erreur chargement devis:', err)
    });
  }

  // ===== MONTANT EN LETTRES =====
  nombreEnLettres(nombre: number): string {
    const units = ['', 'UN', 'DEUX', 'TROIS', 'QUATRE', 'CINQ', 'SIX', 'SEPT', 'HUIT', 'NEUF',
      'DIX', 'ONZE', 'DOUZE', 'TREIZE', 'QUATORZE', 'QUINZE', 'SEIZE',
      'DIX-SEPT', 'DIX-HUIT', 'DIX-NEUF'];
    const tens = ['', '', 'VINGT', 'TRENTE', 'QUARANTE', 'CINQUANTE',
      'SOIXANTE', 'SOIXANTE', 'QUATRE-VINGT', 'QUATRE-VINGT'];

    if (nombre === 0) return 'ZÉRO';

    const convertirGroupe = (n: number): string => {
      let result = '';
      if (n >= 100) {
        if (Math.floor(n / 100) === 1) result += 'CENT ';
        else result += units[Math.floor(n / 100)] + ' CENT ';
        n = n % 100;
      }
      if (n >= 20) {
        const t = Math.floor(n / 10);
        const u = n % 10;
        if (t === 7 || t === 9) {
          result += tens[t] + '-' + units[10 + u] + ' ';
        } else {
          result += tens[t];
          if (u === 1 && t !== 8) result += '-ET-UN ';
          else if (u > 0) result += '-' + units[u] + ' ';
          else result += ' ';
        }
      } else if (n > 0) {
        result += units[n] + ' ';
      }
      return result;
    };

    let entier = Math.floor(nombre);
    const centimes = Math.round((nombre - entier) * 100);
    let result = '';

    if (entier >= 1000000) {
      result += convertirGroupe(Math.floor(entier / 1000000)) + 'MILLION ';
      entier = entier % 1000000;
    }
    if (entier >= 1000) {
      if (Math.floor(entier / 1000) === 1) result += 'MILLE ';
      else result += convertirGroupe(Math.floor(entier / 1000)) + 'MILLE ';
      entier = entier % 1000;
    }
    if (entier > 0) result += convertirGroupe(entier);

    result += 'DIRHAMS';
    if (centimes > 0) result += ' ET ' + convertirGroupe(centimes) + 'CENTIMES';

    return result.trim();
  }

  // ===== GÉNÉRATION PDF =====
  generatePDF(devis: any) {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = 210;
    const margin = 20;

    const img = new Image();
    img.src = 'assets/logo_ds.png';
    img.onload = () => {
      doc.addImage(img, 'PNG', margin, 12, 45, 25);
      this.finalizePDF(doc, devis, pageW, margin);
    };
    img.onerror = () => {
      this.finalizePDF(doc, devis, pageW, margin);
    };
  }

  finalizePDF(doc: jsPDF, devis: any, pageW: number, margin: number) {

    // ===== EN-TÊTE =====
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 100);
    doc.text('19 Rue 20 aout Quartier El Houda Berrechid', margin, 40);
    doc.text('Tél : 0522.51.69.93', margin, 45);
    doc.text('Email : contact@datasoftware.info', margin, 50);
    doc.text('www.datasoftware.info', margin, 55);

    // Cadre client
    doc.setDrawColor(200, 200, 200);
    doc.rect(130, 18, 62, 35);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text(devis.client_nom || '', 133, 27);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    if (devis.client_adresse) doc.text(devis.client_adresse, 133, 34);
    if (devis.client_ice) doc.text('ICE: ' + devis.client_ice, 133, 41);

    // Ligne séparatrice
    doc.setDrawColor(30, 60, 114);
    doc.setLineWidth(0.8);
    doc.line(margin, 60, pageW - margin, 60);

    // ===== NUMÉRO DEVIS =====
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text('Devis N° : ' + devis.numero, margin, 68);

    // ===== TABLEAU INFO =====
    const infoY = 75;
    doc.setFillColor(240, 240, 240);
    doc.rect(margin, infoY, pageW - margin * 2, 8, 'F');

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Date', margin + 2, infoY + 5.5);
    doc.text('N° demande', margin + 32, infoY + 5.5);
    doc.text('Mode de règlement', margin + 72, infoY + 5.5);
    doc.text('Echéance', margin + 122, infoY + 5.5);
    doc.text('Commercial (e)', margin + 148, infoY + 5.5);

    doc.setFont('helvetica', 'normal');
    const dateStr = new Date(devis.created_at).toLocaleDateString('fr-FR');
    doc.text(dateStr, margin + 2, infoY + 13);
    doc.text(devis.mode_reglement || '', margin + 72, infoY + 13);
    if (devis.echeance) {
      doc.text(
        new Date(devis.echeance).toLocaleDateString('fr-FR'),
        margin + 122, infoY + 13
      );
    }
    doc.text(devis.commercial || '', margin + 148, infoY + 13);
    doc.line(margin, infoY + 16, pageW - margin, infoY + 16);

    // ===== TABLEAU ARTICLES =====
    const tableY = infoY + 24;
    doc.setFillColor(240, 240, 240);
    doc.rect(margin, tableY, pageW - margin * 2, 8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Code article', margin + 2, tableY + 5.5);
    doc.text('Désignation', margin + 32, tableY + 5.5);
    doc.text('Qté', margin + 118, tableY + 5.5);
    doc.text('PU', margin + 133, tableY + 5.5);
    doc.text('Montant HT', margin + 148, tableY + 5.5);

    let rowY = tableY + 8;
    doc.setFont('helvetica', 'normal');

    const items = Array.isArray(devis.items) ? devis.items : [];
    for (const item of items) {
      doc.text(item.code_article || '', margin + 2, rowY + 5);
      const lines = doc.splitTextToSize(item.designation || '', 82);
      doc.text(lines, margin + 32, rowY + 5);
      doc.text(String(item.quantite), margin + 118, rowY + 5);
      doc.text(parseFloat(item.prix_unitaire).toFixed(2), margin + 133, rowY + 5);
      doc.text(parseFloat(item.montant_ht).toFixed(2), margin + 148, rowY + 5);
      rowY += Math.max(lines.length * 6, 10);
      doc.line(margin, rowY, pageW - margin, rowY);
    }

    // ===== TOTAUX =====
    const totY = rowY + 10;
    doc.setFillColor(245, 245, 245);
    doc.rect(120, totY, 70, 30, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Total HT', 122, totY + 7);
    doc.text('T.V.A ' + devis.tva + '%', 122, totY + 15);
    doc.text('Net à payer TTC', 122, totY + 23);

    doc.setFont('helvetica', 'normal');
    doc.text(parseFloat(devis.total_ht).toFixed(2) + ' MAD', 158, totY + 7);
    doc.text(parseFloat(devis.total_tva).toFixed(2) + ' MAD', 158, totY + 15);
    doc.setFont('helvetica', 'bold');
    doc.text(parseFloat(devis.total_ttc).toFixed(2) + ' MAD', 158, totY + 23);

    // ===== MONTANT EN LETTRES =====
    const lettresY = totY + 38;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    doc.text('Arrêté le présent devis à la somme de :', margin, lettresY);

    const montantLettres = this.nombreEnLettres(parseFloat(devis.total_ttc));
    const lignes = doc.splitTextToSize(montantLettres, 170);
    doc.text(lignes, margin, lettresY + 7);

    // ===== PAYMENT TERMS =====
    const termsY = lettresY + 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Payment Terms :', margin, termsY);
    doc.setFont('helvetica', 'normal');
    doc.text(
      '50% advance payment upon order confirmation and 50% upon delivery',
      margin + 32, termsY
    );

    // ===== PIED DE PAGE =====
    const footY = 270;
    doc.setDrawColor(30, 60, 114);
    doc.setLineWidth(0.5);
    doc.line(margin, footY, pageW - margin, footY);

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text(
      'Siège social : 19 Rue 20 aout Quartier El Houda Berrechid  Tél :0522.51.69.93',
      margin, footY + 5
    );
    doc.text(
      'Email : contact@datasoftware.info  www.datasoftware.info',
      margin, footY + 9
    );
    doc.text(
      'RC : 9719-Patente : 40774559-IF : 15254481-Cnss : 4471041 ICE : 001689532000087  RIB : 007 621 0014438000000268 02',
      margin, footY + 13
    );
    doc.text('CODE SWIFT : BCMAMAMC', margin, footY + 17);

    doc.save('Devis-' + devis.numero + '.pdf');
  }

  getStatutClass(statut: string): string {
    switch(statut) {
      case 'accepte': return 'badge-success';
      case 'refuse': return 'badge-danger';
      case 'envoye': return 'badge-info';
      default: return 'badge-warning';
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
