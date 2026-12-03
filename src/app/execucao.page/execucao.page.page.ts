import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonContent, IonButton, IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, playOutline, documentTextOutline } from 'ionicons/icons';
import { addDoc, collection, serverTimestamp, Timestamp } from 'firebase/firestore';
import { AppHeaderComponent } from '../app-header/app-header.component';
import { MachineCardComponent, LinhaExecucao } from '../machine-card/machine-card.component';
import { FirebaseService } from '../services/firebase.service';
import { Maquina, Rota, RotaStop, TecnicaPreditiva } from '../models';

@Component({
  selector: 'app-execucao.page',
  standalone: true,
  templateUrl: './execucao.page.page.html',
  styleUrls: ['./execucao.page.page.scss'],
  imports: [
    IonContent, IonButton, IonIcon, IonSpinner, RouterLink,
    AppHeaderComponent, MachineCardComponent,
  ],
})
export class ExecucaoPagePage implements OnInit {
  rota: Rota | null = null;
  catalogo: TecnicaPreditiva[] = [];
  carregando = true;
  erro = '';
  salvando = false;
  editando: number | null = null;
  maquinaAtual: Maquina | null = null;
  tecnicasDoPonto: TecnicaPreditiva[] = [];
  valores: Record<string, number> = {};
  anomalias: Record<string, string[]> = {};
  execucaoId = '';

  private cdr = inject(ChangeDetectorRef);
  private firebase = inject(FirebaseService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  constructor() {
    addIcons({ checkmarkCircleOutline, playOutline, documentTextOutline });
  }

  ngOnInit(): void {
    const id =
      this.route.snapshot.paramMap.get('id') ||
      this.route.snapshot.queryParamMap.get('id');

    this.firebase.getTecnicas().subscribe({
      next: (lista) => {
        this.catalogo = lista ?? [];
        this.cdr.detectChanges();
      },
    });

    if (!id) {
      this.erro = 'Rota não informada.';
      this.carregando = false;
      return;
    }
    void this.carregar(id);
  }

  async carregar(id: string): Promise<void> {
    this.carregando = true;
    this.erro = '';
    try {
      this.rota = await this.firebase.getRota(id);
      if (!this.rota) this.erro = 'Rota não encontrada.';
    } catch (e) {
      console.error('[EXECUCAO]', e);
      this.erro = 'Erro ao carregar rota';
    } finally {
      this.carregando = false;
      this.cdr.detectChanges();
    }
  }

  doneCount(): number {
    return this.rota?.stops.filter((s) => s.concluido).length ?? 0;
  }

  progresso(): number {
    if (!this.rota?.stops.length) return 0;
    return Math.round((this.doneCount() / this.rota.stops.length) * 100);
  }

  rotuloStatus(s: string): string {
    const map: Record<string, string> = {
      planejada: 'Planejada',
      em_execucao: 'Em execução',
      concluida: 'Concluída',
    };
    return map[s] || s;
  }

  nomeTecnica(id: string): string {
    return this.catalogo.find((t) => t.id === id || t.nome === id)?.nome || id;
  }

  nomesTecnicas(ids: string[] | undefined): string {
    if (!ids?.length) return 'Sem técnicas';
    return ids.map((id) => this.nomeTecnica(id)).join(' · ');
  }

  async abrirStop(ordem: number): Promise<void> {
    if (!this.rota) return;
    const stop = this.rota.stops.find((s) => s.ordem === ordem);
    if (!stop) return;
    this.editando = ordem;
    this.valores = {};
    this.anomalias = {};
    this.tecnicasDoPonto = this.resolverTecnicas(stop);
    this.maquinaAtual = await this.carregarMaquina(stop);
    this.cdr.detectChanges();
  }

  fecharStop(): void {
    this.editando = null;
    this.maquinaAtual = null;
    this.tecnicasDoPonto = [];
    this.cdr.detectChanges();
  }

async salvarPonto(linhas: LinhaExecucao[]): Promise<void> {
  if (!this.rota || !this.maquinaAtual || this.salvando) return;

  const stop = this.rota.stops.find((s) => s.ordem === this.editando);
  if (!stop) return;

  this.salvando = true;
  this.cdr.detectChanges();

  try {
    this.execucaoId = await this.firebase.salvarPonto({
      execucaoId: this.execucaoId || undefined,
      rotaId: this.rota.id,
      rotaNome: this.rota.nome,
      equipeId: this.rota.equipeId,
      equipeNome: this.rota.equipeNome,
      percentual: this.progresso(),
      maquinaId: this.maquinaAtual.id,
      maquinaTag: this.maquinaAtual.tag,
      maquinaNome: this.maquinaAtual.nome,
      itens: linhas.map((linha) => {
        const campo = linha.tecnica.campoPrincipal;
        const anomalias = this.anomalias[linha.chave] ?? [];
        return {
          pecaId: linha.peca?.id,
          pecaNome: linha.peca?.nome,
          pontoId: linha.ponto?.id,
          pontoNome: linha.ponto?.nome,
          tecnicaId: linha.tecnica.id,
          tecnicaNome: linha.tecnica.nome,
          campoPrincipal: Array.isArray(campo) ? String(campo[0] ?? '') : String(campo ?? ''),
          unidade: linha.tecnica.unidade,
          valor: this.valores[linha.chave] ?? 0,
          anomalias,
          julgamento: this.julgar(anomalias),
        };
      }),
    });

    stop.concluido = true;
    const ordem = stop.ordem;
    this.fecharStop();

    const prox =
      this.rota.stops.find((s) => !s.concluido && s.ordem > ordem) ||
      this.rota.stops.find((s) => !s.concluido);

    if (prox) await this.abrirStop(prox.ordem);
  } catch (e) {
    console.error('[LEITURA]', e);
    this.erro = 'Erro ao salvar a coleta.';
  } finally {
    this.salvando = false;
    this.cdr.detectChanges();
  }
}
  gerarRelatorio(): void {
    if (!this.rota) return;
    void this.router.navigate(['/ordens'], { queryParams: { rotaId: this.rota.id } });
  }

  private resolverTecnicas(stop: RotaStop): TecnicaPreditiva[] {
    return (stop.tecnicas ?? [])
      .map((id) => this.catalogo.find((t) => t.id === id || t.nome === id))
      .filter((t): t is TecnicaPreditiva => !!t);
  }

  private carregarMaquina(stop: RotaStop): Promise<Maquina> {
    const fallback: Maquina = {
      id: stop.maquinaId,
      tag: stop.tag,
      nome: stop.nome,
      setor: '',
      tecnicas: stop.tecnicas,
    };
    return new Promise((resolve) => {
      this.firebase.getMaquina().subscribe({
        next: (lista) => resolve((lista ?? []).find((m) => m.id === stop.maquinaId) ?? fallback),
        error: () => resolve(fallback),
      });
    });
  }

  private julgar(anomalias: string[]): 'normal' | 'atencao' | 'critico' {
    if (!anomalias.length) return 'normal';
    if (anomalias.length >= 2) return 'critico';
    return 'atencao';
  }
}