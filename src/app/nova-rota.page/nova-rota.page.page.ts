import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonContent, IonButton, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  thermometerOutline,
  pulseOutline,
  waterOutline,
  flashOutline,
  speedometerOutline,
  analyticsOutline,
  eyeOutline,
  constructOutline,
  radioOutline,
  gitCompareOutline,
  checkmarkOutline,
  chevronForwardOutline,
  chevronBackOutline,
} from 'ionicons/icons';
import { AppHeaderComponent } from '../app-header/app-header.component';
import { FirebaseService } from '../services/firebase.service';
import {
  TecnicaPreditiva,
  Maquina,
  Equipe,
  RotaStop,
  Rota,
  RotaStopTecnica,
} from '../models';

@Component({
  selector: 'app-nova-rota.page',
  templateUrl: './nova-rota.page.page.html',
  styleUrls: ['./nova-rota.page.page.scss'],
  standalone: true,
  imports: [IonContent, IonButton, IonIcon, FormsModule, AppHeaderComponent],
})
export class NovaRotaPagePage implements OnInit {
  /** 1 = técnicas, 2 = equipe, 3 = equipamentos, 4 = revisar */
  passo = 1;

  tecnicas: TecnicaPreditiva[] = [];
  equipes: Equipe[] = [];
  maquinas: Maquina[] = [];

  selecionadas = new Set<string>();

  equipeId = '';
  ordem: Maquina[] = [];
  nomeRota = '';
  observacoes = '';

  /** maquinaId → lista de tecnicaIds */
  tecnicasPorMaquina: Record<string, string[]> = {};

  /** maquinaId → detalhe opcional (peça/ponto) por técnica */
  detalhesPorMaquina: Record<string, RotaStopTecnica[]> = {};

  salvando = false;
  erro = '';

  private cdr = inject(ChangeDetectorRef);
  private firebaseService = inject(FirebaseService);
  private router = inject(Router);

  constructor() {
    addIcons({
      thermometerOutline,
      pulseOutline,
      waterOutline,
      flashOutline,
      speedometerOutline,
      analyticsOutline,
      eyeOutline,
      constructOutline,
      radioOutline,
      gitCompareOutline,
      checkmarkOutline,
      chevronForwardOutline,
      chevronBackOutline,
    });
  }

  ngOnInit(): void {
    this.carregarTecnicas();
    this.carregarEquipes();
    this.carregarMaquinas();
  }

  // --------------------------------------------------
  // Carregamento
  // --------------------------------------------------

  private carregarTecnicas(): void {
    this.firebaseService.getTecnicas().subscribe({
      next: (dados) => {
        this.tecnicas = (dados ?? [])
          .filter((t) => t.ativo !== false)
          .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[TECNICAS]', err);
        this.erro = 'Não foi possível carregar as técnicas.';
        this.cdr.detectChanges();
      },
    });
  }

  private carregarEquipes(): void {
    this.firebaseService.getEquipes().subscribe({
      next: (dados) => {
        this.equipes = (dados ?? []).filter((e) => e.ativa !== false);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[EQUIPES]', err);
        this.erro = 'Não foi possível carregar as equipes.';
        this.cdr.detectChanges();
      },
    });
  }

  private carregarMaquinas(): void {
    this.firebaseService.getMaquina().subscribe({
      next: (dados) => {
        this.maquinas = (dados ?? []).filter((m) => m.ativa !== false);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[MAQUINAS]', err);
        this.erro = 'Não foi possível carregar as máquinas.';
        this.cdr.detectChanges();
      },
    });
  }

  // --------------------------------------------------
  // Passo 1 – Técnicas
  // --------------------------------------------------

  toggleTecnica(id: string): void {
    if (this.selecionadas.has(id)) {
      this.selecionadas.delete(id);
    } else {
      this.selecionadas.add(id);
    }
    this.selecionadas = new Set(this.selecionadas);
  }

  isSelecionada(id: string): boolean {
    return this.selecionadas.has(id);
  }

  // --------------------------------------------------
  // Passo 2 – Equipe
  // --------------------------------------------------

  selecionarEquipe(id: string): void {
    this.equipeId = id;
  }

  nomeEquipe(): string {
    return this.equipes.find((e) => e.id === this.equipeId)?.nome ?? '—';
  }

  // --------------------------------------------------
  // Passo 3 – Máquinas e ordem
  // --------------------------------------------------

  isMaquinaSelecionada(id: string): boolean {
    return this.ordem.some((m) => m.id === id);
  }

  toggleMaquina(m: Maquina): void {
    const idx = this.ordem.findIndex((x) => x.id === m.id);

    if (idx >= 0) {
      this.ordem.splice(idx, 1);
      delete this.tecnicasPorMaquina[m.id];
      delete this.detalhesPorMaquina[m.id];
    } else {
      this.ordem.push(m);
      // herda as técnicas globais da rota
      this.tecnicasPorMaquina[m.id] = [...this.selecionadas];
      this.detalhesPorMaquina[m.id] = [];
    }

    this.ordem = [...this.ordem];
  }

  posicao(m: Maquina): number {
    return this.ordem.findIndex((x) => x.id === m.id) + 1;
  }

  mover(idx: number, dir: -1 | 1): void {
    const novo = idx + dir;
    if (novo < 0 || novo >= this.ordem.length) return;

    const arr = [...this.ordem];
    [arr[idx], arr[novo]] = [arr[novo], arr[idx]];
    this.ordem = arr;
  }

  /** Liga/desliga uma técnica específica de uma máquina */
  toggleTecnicaMaquina(maquinaId: string, tecnicaId: string): void {
    if (!this.tecnicasPorMaquina[maquinaId]) {
      this.tecnicasPorMaquina[maquinaId] = [];
    }

    const lista = this.tecnicasPorMaquina[maquinaId];
    const idx = lista.indexOf(tecnicaId);

    if (idx >= 0) {
      lista.splice(idx, 1);
      // remove detalhe da técnica se existir
      this.detalhesPorMaquina[maquinaId] = (
        this.detalhesPorMaquina[maquinaId] ?? []
      ).filter((d) => d.tecnicaId !== tecnicaId);
    } else {
      lista.push(tecnicaId);
    }

    this.tecnicasPorMaquina = { ...this.tecnicasPorMaquina };
  }

  isTecnicaNaMaquina(maquinaId: string, tecnicaId: string): boolean {
    return (this.tecnicasPorMaquina[maquinaId] ?? []).includes(tecnicaId);
  }

  /**
   * Define (ou limpa) a peça/ponto de uma técnica na máquina.
   * Peça e ponto são sempre opcionais.
   */
  definirDetalheTecnica(
    maquinaId: string,
    tecnicaId: string,
    pecaId?: string,
    pontoId?: string
  ): void {
    if (!this.detalhesPorMaquina[maquinaId]) {
      this.detalhesPorMaquina[maquinaId] = [];
    }

    const lista = this.detalhesPorMaquina[maquinaId];
    const idx = lista.findIndex((d) => d.tecnicaId === tecnicaId);

    const detalhe: RotaStopTecnica = {
      tecnicaId,
      ...(pecaId ? { pecaId } : {}),
      ...(pontoId ? { pontoId } : {}),
    };

    if (idx >= 0) {
      if (!pecaId && !pontoId) {
        lista.splice(idx, 1);
      } else {
        lista[idx] = detalhe;
      }
    } else if (pecaId || pontoId) {
      lista.push(detalhe);
    }

    this.detalhesPorMaquina = { ...this.detalhesPorMaquina };
  }

  getDetalheTecnica(
    maquinaId: string,
    tecnicaId: string
  ): RotaStopTecnica | undefined {
    return (this.detalhesPorMaquina[maquinaId] ?? []).find(
      (d) => d.tecnicaId === tecnicaId
    );
  }

  // --------------------------------------------------
  // Navegação dos passos
  // --------------------------------------------------

  podeAvancar(): boolean {
    if (this.passo === 1) return this.selecionadas.size > 0;
    if (this.passo === 2) return !!this.equipeId;
    if (this.passo === 3) return this.ordem.length > 0;
    if (this.passo === 4) return this.nomeRota.trim().length > 2;
    return false;
  }

  avancar(): void {
    if (!this.podeAvancar() || this.salvando) return;

    if (this.passo < 4) {
      this.passo++;
      if (this.passo === 4 && !this.nomeRota.trim()) {
        this.nomeRota = this.sugerirNome();
      }
      this.erro = '';
      return;
    }

    void this.salvar();
  }

  voltar(): void {
    if (this.passo > 1 && !this.salvando) {
      this.passo--;
      this.erro = '';
    }
  }

  private sugerirNome(): string {
    const nomes = [...this.selecionadas]
      .map((id) => this.tecnicas.find((t) => t.id === id)?.nome)
      .filter(Boolean)
      .slice(0, 2)
      .join(' + ');
    return `Rota ${nomes || 'preditiva'}`;
  }

  // --------------------------------------------------
  // Salvar
  // --------------------------------------------------

  async salvar(): Promise<void> {
    if (!this.podeAvancar() || this.salvando) return;

    this.salvando = true;
    this.erro = '';

    try {
      const equipe = this.equipes.find((e) => e.id === this.equipeId);

      const stops: RotaStop[] = this.ordem.map((m, index) => {
        const tecnicasDaMaquina =
          this.tecnicasPorMaquina[m.id] ?? [...this.selecionadas];

        const detalhes = this.detalhesPorMaquina[m.id] ?? [];

        return {
          maquinaId: m.id,
          tag: m.tag,
          nome: m.nome,
          setor: m.setor,
          ordem: index + 1,
          concluido: false,
          tecnicas: tecnicasDaMaquina,
          tecnicasDetalhadas: detalhes.length ? detalhes : undefined,
        };
      });

      const payload: Partial<Rota> = {
        nome: this.nomeRota.trim(),
        equipeId: this.equipeId,
        equipeNome: equipe?.nome,
        tecnicas: [...this.selecionadas],
        status: 'planejada',
        stops,
      };

      const rotaId = await this.firebaseService.salvarRota(payload);

      await this.router.navigate(['/execucao'], {
        queryParams: { id: rotaId },
      });
    } catch (err) {
      console.error('[SALVAR ROTA]', err);
      this.erro =
        err instanceof Error ? err.message : 'Erro ao salvar a rota.';
    } finally {
      this.salvando = false;
      this.cdr.detectChanges();
    }
  }
}