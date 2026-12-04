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
  /** 1 = técnicas, 2 = máquinas, 3 = revisar */
  passo = 1;

  tecnicas: TecnicaPreditiva[] = [];
  maquinas: Maquina[] = [];

  selecionadas = new Set<string>();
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
    // nova referência para o template reavaliar [class.selecionado]
    this.selecionadas = new Set(this.selecionadas);
    this.cdr.detectChanges();
  }

  isSelecionada(id: string): boolean {
    return this.selecionadas.has(id);
  }

  // --------------------------------------------------
  // Passo 2 – Máquinas e ordem
  // --------------------------------------------------

  isMaquinaSelecionada(id: string): boolean {
    return this.ordem.some((m) => m.id === id);
  }

  toggleMaquina(m: Maquina): void {
    const idx = this.ordem.findIndex((x) => x.id === m.id);

    if (idx >= 0) {
      this.ordem = this.ordem.filter((x) => x.id !== m.id);
      delete this.tecnicasPorMaquina[m.id];
      delete this.detalhesPorMaquina[m.id];
    } else {
      this.ordem = [...this.ordem, m];
      this.tecnicasPorMaquina[m.id] = [...this.selecionadas];
      this.detalhesPorMaquina[m.id] = [];
    }

    this.tecnicasPorMaquina = { ...this.tecnicasPorMaquina };
    this.detalhesPorMaquina = { ...this.detalhesPorMaquina };
    this.cdr.detectChanges();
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
    this.cdr.detectChanges();
  }

  toggleTecnicaMaquina(maquinaId: string, tecnicaId: string): void {
    if (!this.tecnicasPorMaquina[maquinaId]) {
      this.tecnicasPorMaquina[maquinaId] = [];
    }

    const lista = [...this.tecnicasPorMaquina[maquinaId]];
    const idx = lista.indexOf(tecnicaId);

    if (idx >= 0) {
      lista.splice(idx, 1);
      this.detalhesPorMaquina[maquinaId] = (
        this.detalhesPorMaquina[maquinaId] ?? []
      ).filter((d) => d.tecnicaId !== tecnicaId);
    } else {
      lista.push(tecnicaId);
    }

    this.tecnicasPorMaquina = {
      ...this.tecnicasPorMaquina,
      [maquinaId]: lista,
    };
    this.detalhesPorMaquina = { ...this.detalhesPorMaquina };
    this.cdr.detectChanges();
  }

  isTecnicaNaMaquina(maquinaId: string, tecnicaId: string): boolean {
    return (this.tecnicasPorMaquina[maquinaId] ?? []).includes(tecnicaId);
  }

  definirDetalheTecnica(
    maquinaId: string,
    tecnicaId: string,
    pecaId?: string,
    pontoId?: string
  ): void {
    if (!this.detalhesPorMaquina[maquinaId]) {
      this.detalhesPorMaquina[maquinaId] = [];
    }

    const lista = [...(this.detalhesPorMaquina[maquinaId] ?? [])];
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

    this.detalhesPorMaquina = {
      ...this.detalhesPorMaquina,
      [maquinaId]: lista,
    };
    this.cdr.detectChanges();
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
    if (this.passo === 2) return this.ordem.length > 0;
    if (this.passo === 3) return this.nomeRota.trim().length > 2;
    return false;
  }

  avancar(): void {
    if (!this.podeAvancar() || this.salvando) return;

    if (this.passo < 3) {
      this.passo++;
      // ao entrar no passo 3 (revisar), sugere nome se estiver vazio
      if (this.passo === 3 && !this.nomeRota.trim()) {
        this.nomeRota = this.sugerirNome();
      }
      this.erro = '';
      this.cdr.detectChanges();
      return;
    }

    void this.salvar();
  }

  voltar(): void {
    if (this.passo > 1 && !this.salvando) {
      this.passo--;
      this.erro = '';
      this.cdr.detectChanges();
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
  if (!this.podeAvancar() || this.salvando) {
    console.warn('[SALVAR] Operação cancelada', {
      podeAvancar: this.podeAvancar(),
      salvando: this.salvando,
    });
    return;
  }

  this.salvando = true;
  this.erro = '';
  this.cdr.detectChanges();

  try {
    console.log('=================================');
    console.log('[SALVAR] INICIANDO SALVAMENTO');
    console.log('=================================');

    console.log('[SALVAR] Nome da rota:', this.nomeRota);
    console.log('[SALVAR] Técnicas selecionadas:', [...this.selecionadas]);
    console.log('[SALVAR] Ordem:', this.ordem);

    const stops: RotaStop[] = this.ordem.map((m, index) => {
      console.log(`[STOP ${index + 1}] Máquina recebida`, m);

      const tecnicasDaMaquina =
        this.tecnicasPorMaquina[m.id] ?? [...this.selecionadas];

      const detalhes =
        this.detalhesPorMaquina[m.id] ?? [];

      const stop: any = {
        maquinaId: m.id ?? null,
        tag: m.tag ?? null,
        nome: m.nome ?? null,
        setor: m.setor ?? null,
        ordem: index + 1,
        concluido: false,
        tecnicas: tecnicasDaMaquina,
      };

      // Só adiciona se existir
      if (detalhes.length > 0) {
        stop.tecnicasDetalhadas = detalhes;
      }

      console.log(`[STOP ${index + 1}] Objeto gerado`, stop);

      return stop;
    });

    const payload: Partial<Rota> = {
      nome: this.nomeRota.trim(),
      tecnicas: [...this.selecionadas],
      status: 'planejada',
      stops,
    };

    console.log('=================================');
    console.log('[SALVAR] PAYLOAD FINAL');
    console.log(payload);
    console.log(
      '[SALVAR] PAYLOAD JSON',
      JSON.stringify(payload, null, 2)
    );
    console.log('=================================');

    // Procura undefined recursivamente
    const verificarUndefined = (
      obj: any,
      caminho = 'payload'
    ) => {
      if (obj === undefined) {
        console.error(
          '[ERRO] Undefined encontrado em:',
          caminho
        );
        return;
      }

      if (Array.isArray(obj)) {
        obj.forEach((item, index) => {
          verificarUndefined(
            item,
            `${caminho}[${index}]`
          );
        });
        return;
      }

      if (obj && typeof obj === 'object') {
        Object.keys(obj).forEach((key) => {
          verificarUndefined(
            obj[key],
            `${caminho}.${key}`
          );
        });
      }
    };

    verificarUndefined(payload);

    const rotaId =
      await this.firebaseService.salvarRota(payload);

    console.log('[SALVAR] ROTA SALVA COM SUCESSO');
    console.log('[SALVAR] ID:', rotaId);

    await this.router.navigate(['/execucao.page'], {
      queryParams: {
        id: rotaId,
      },
    });
  } catch (err) {
    console.error('[SALVAR] ERRO COMPLETO:', err);

    this.erro =
      err instanceof Error
        ? err.message
        : 'Erro ao salvar a rota.';
  } finally {
    this.salvando = false;
    this.cdr.detectChanges();
  }
}}
