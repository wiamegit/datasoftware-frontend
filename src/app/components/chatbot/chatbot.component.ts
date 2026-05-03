import { Component, OnInit, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isLoading?: boolean;
}

interface QuickAction {
  icon: string;
  label: string;
  prompt: string;
}

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chatbot.component.html',
  styleUrls: ['./chatbot.component.css']
})
export class ChatbotComponent implements OnInit, AfterViewChecked {
  @ViewChild('messagesContainer') messagesContainer!: ElementRef;
  @ViewChild('inputField') inputField!: ElementRef;

  isOpen = false;
  hasUnread = true;
  isLoading = false;
  userInput = '';
  inputFocused = false;
  messages: Message[] = [];
  private shouldScroll = false;

  private readonly API_BASE = 'https://datasoftware-backend-production.up.railway.app/api';

  quickActions: QuickAction[] = [
    { icon: '📦', label: 'État du stock',
      prompt: 'Donne-moi un résumé complet du stock actuel, produits en alerte inclus.' },
    { icon: '📊', label: 'Résumé des ventes',
      prompt: 'Génère un résumé des ventes d\'aujourd\'hui : CA, nombre de transactions, mode de paiement dominant.' },
    { icon: '⚠️', label: 'Alertes stock faible',
      prompt: 'Quels produits sont en stock faible et nécessitent un réapprovisionnement urgent ?' },
    { icon: '💡', label: 'Conseils commande',
      prompt: 'Quels produits me conseilles-tu de commander en priorité ?' },
  ];

  constructor(private http: HttpClient) {}

  ngOnInit() {
    setTimeout(() => { this.hasUnread = true; }, 2000);
  }

  ngAfterViewChecked() {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  toggleChat() {
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      this.hasUnread = false;
      setTimeout(() => this.inputField?.nativeElement?.focus(), 350);
    }
  }

  clearChat() { this.messages = []; }

  onEnterPress(event: KeyboardEvent) {
    if (!event.shiftKey) { event.preventDefault(); this.sendMessage(); }
  }

  sendQuickAction(action: QuickAction) {
    this.userInput = action.prompt;
    this.sendMessage();
  }

  async sendMessage() {
    const text = this.userInput.trim();
    if (!text || this.isLoading) return;
    this.userInput = '';
    this.isLoading = true;

    this.messages.push({ role: 'user', content: text, timestamp: new Date() });
    const loadingMsg: Message = { role: 'assistant', content: '', timestamp: new Date(), isLoading: true };
    this.messages.push(loadingMsg);
    this.shouldScroll = true;

    try {
      const history = this.messages
        .filter(m => !m.isLoading).slice(0, -1)
        .map(m => ({ role: m.role, content: m.content }));

      const response = await this.http.post<{ reply: string }>(
        `${this.API_BASE}/chatbot`,
        { message: text, history },
        { headers: new HttpHeaders({
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token') || ''}`
        })}
      ).toPromise();

      const idx = this.messages.indexOf(loadingMsg);
      if (idx !== -1) this.messages[idx] = {
        role: 'assistant', content: response?.reply || 'Pas de réponse.', timestamp: new Date()
      };
    } catch {
      const idx = this.messages.indexOf(loadingMsg);
      if (idx !== -1) this.messages[idx] = {
        role: 'assistant',
        content: '❌ Erreur serveur. Vérifiez que le backend tourne sur le port 3000.',
        timestamp: new Date()
      };
    }

    this.isLoading = false;
    this.shouldScroll = true;
  }

  formatMessage(content: string): string {
    return content
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/`(.*?)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
  }

  private scrollToBottom() {
    try { this.messagesContainer.nativeElement.scrollTop = this.messagesContainer.nativeElement.scrollHeight; }
    catch {}
  }
}
