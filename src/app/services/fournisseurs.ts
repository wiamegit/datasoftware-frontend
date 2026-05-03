import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class FournisseursService {
  private apiUrl = 'https://datasoftware-backend-production.up.railway.app/api/fournisseurs';

  constructor(private http: HttpClient) {}

  private getHeaders() {
    const token = localStorage.getItem('token');
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  getAll(): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl, { headers: this.getHeaders() });
  }

  create(fournisseur: any): Observable<any> {
    return this.http.post(this.apiUrl, fournisseur, { headers: this.getHeaders() });
  }

  update(id: number, fournisseur: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, fournisseur, { headers: this.getHeaders() });
  }

  delete(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`, { headers: this.getHeaders() });
  }
}
