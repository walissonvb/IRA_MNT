import {
  Component,
  Input,
  Output,
  EventEmitter
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { addIcons } from 'ionicons';
import { chevronUpOutline, chevronDownOutline } from 'ionicons/icons'
import {
  IonIcon,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonBadge,
  IonGrid,
  IonRow,
  IonCol,
  IonChip,
  IonButton
} from '@ionic/angular';

import {
  Maquina,
  TecnicaPreditiva, Peca, PontoColeta
} from '../models';

export interface LinhaExecucao {
  chave: string;
  tecnica: TecnicaPreditiva;
  peca?: Peca;
  ponto?: PontoColeta;
}

@Component({
  selector: 'app-machine-card',
  standalone: true,
  templateUrl: './machine-card.component.html',
  styleUrls: ['./machine-card.component.scss'],
  imports: [
    CommonModule,
    IonIcon,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonBadge,
    IonGrid,
    IonRow,
    IonCol,
    IonChip,
    IonButton
  ]
})

export class MachineCardComponent {
  @Input({ required: true }) maquina!: Maquina;
  @Input() modo: 'consulta' | 'execucao' = 'consulta';
  @Input() tecnicas: TecnicaPreditiva[] = [];
  @Input() valores: Record<string, number> = {};
  @Input() anomalias: Record<string, string[]> = {};
  @Input() salvando = false;

  @Output() valoresChange = new EventEmitter<Record<string, number>>();
  @Output() anomaliasChange = new EventEmitter<Record<string, string[]>>();
  @Output() editar = new EventEmitter<Maquina>();
  @Output() excluir = new EventEmitter<string>();
  @Output() voltar = new EventEmitter<void>();
  @Output() confirmar = new EventEmitter<LinhaExecucao[]>();

  pecaAberta: string | null = null;

  constructor() {
    addIcons({ chevronUpOutline, chevronDownOutline });
  }
  get pecasDaMaquina(): Peca[] {
    if (this.maquina?.ativa === false) return [];
    return this.maquina?.pecas ?? [];
  }

  linhasDaPeca(peca: Peca): LinhaExecucao[] {
    const linhas: LinhaExecucao[] = [];

    for (const tecnica of this.tecnicas ?? []) {
      const pontos = (peca.pontos ?? []).filter((p) =>
        (p.tecnicaIds ?? []).some((id) => this.mesmo(id, tecnica)),
      );

      if (pontos.length) {
        for (const ponto of pontos) {
          linhas.push({
            chave: `${peca.id}|${ponto.id}|${tecnica.id}`,
            tecnica,
            peca,
            ponto,
          });
        }
        continue;
      }

      const marcada = (peca.inspecao ?? []).some((id) => this.mesmo(id, tecnica));
      if (marcada) {
        linhas.push({
          chave: `${peca.id}|${tecnica.id}`,
          tecnica,
          peca,
        });
      }
    }

    return linhas;
  }

   get linhasMaquina(): LinhaExecucao[] {
  if (this.pecasDaMaquina.length) {
    return this.pecasDaMaquina.flatMap(
      (peca) => this.linhasDaPeca(peca)
    );
  }

  return this.linhasMaquina;
}


 get linhas(): LinhaExecucao[] {
  if (this.pecasDaMaquina.length) {
    return this.pecasDaMaquina.flatMap(
      (peca) => this.linhasDaPeca(peca)
    );
  }

  return this.linhas;
}
  
  getStatusColor(status?: string): string {
    if (status === 'critico') return 'danger';
    if (status === 'atencao') return 'warning';
    return 'success';
  }

  campo(t: TecnicaPreditiva): string {
    const bruto = t.campoPrincipal as unknown;
    if (Array.isArray(bruto)) return String(bruto[0] ?? t.nome);
    return String(bruto ?? t.nome);
  }

  ajustar(chave: string, delta: number): void {
    const atual = this.valores[chave] ?? 0;
    let proximo = Math.round((atual + delta) * 10) / 10;
    if (proximo < 0) proximo = 0;
    if (proximo > 99.9) proximo = 99.9;
    this.valores = { ...this.valores, [chave]: proximo };
    this.valoresChange.emit(this.valores);
  }

  dezena(chave: string): number {
    return Math.floor(this.inteiro(chave) / 10);
  }
  unidade(chave: string): number {
    return this.inteiro(chave) % 10;
  }
  decimal(chave: string): number {
    const v = this.valores[chave] ?? 0;
    return Math.round((v - Math.floor(v + 1e-6)) * 10) % 10;
  }

  marcada(chave: string, item: string): boolean {
    return (this.anomalias[chave] ?? []).includes(item);
  }

  toggleAnomalia(chave: string, item: string): void {
    const lista = [...(this.anomalias[chave] ?? [])];
    const i = lista.indexOf(item);
    if (i >= 0) lista.splice(i, 1);
    else lista.push(item);
    this.anomalias = { ...this.anomalias, [chave]: lista };
    this.anomaliasChange.emit(this.anomalias);
  }

  confirmarColeta(): void {
    const linhas = this.pecasDaMaquina.length
      ? this.pecasDaMaquina.flatMap((peca) => this.linhasDaPeca(peca))
      : this.linhas;
    this.confirmar.emit(linhas);
  }

  private inteiro(chave: string): number {
    return Math.floor((this.valores[chave] ?? 0) + 1e-6);
  }

  private mesmo(idOuNome: string, tecnica: TecnicaPreditiva): boolean {
    return idOuNome === tecnica.id || idOuNome === tecnica.nome;
  }
  quantitativa(t: TecnicaPreditiva): boolean {
    const campo = Array.isArray(t.campoPrincipal)
      ? t.campoPrincipal.join(' ')
      : String(t.campoPrincipal ?? '');

    const texto = `${t.nome} ${campo}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    return /termograf|temperatura|vibrac|oleo|nivel/.test(texto);
  }
  togglePeca(id: string): void {
    this.pecaAberta = this.pecaAberta === id ? null : id;
  }
}