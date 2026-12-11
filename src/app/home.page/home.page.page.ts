import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { IonContent, IonButton, IonCard } from '@ionic/angular';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { FirebaseService } from '../services/firebase.service';
import { DashboardAlerta, Rota, StatCard } from '../models';
import { AppHeaderComponent } from '../app-header/app-header.component';
import { CarrocelComponent } from '../carrocel/carrocel.component';

const STATUS_LABEL: Record<string, string> = {
  planejada: 'Planejada',
  em_execucao: 'Em execução',
  concluida: 'Concluída',
};

const JULGAMENTO_LABEL: Record<string, string> = {
  normal: 'Normal',
  atencao: 'Atenção',
  critico: 'Crítico',
};

@Component({
  selector: 'app-home.page',
  standalone: true,
  templateUrl: './home.page.page.html',
  styleUrls: ['./home.page.page.scss'],
  imports: [
    IonCard,
    IonContent,
    IonButton,
    RouterLink,
    AppHeaderComponent,
    CarrocelComponent,
  ],
})
export class HomePagePage implements OnInit, OnDestroy {
  carregando = true;
  erro = '';

  kicker = 'Planta Norte';

  rotas: Rota[] = [];
  alertas: DashboardAlerta[] = [];

  stats: StatCard[] = [
    {
      label: 'Máquinas',
      value: '—',
      hint: 'Total cadastrado',
      link: '/maquina.page',
    },
    {
      label: 'Críticas',
      value: '—',
      hint: 'Prioridade alta',
      link: '/maquina.page',
    },
    {
      label: 'Rotas',
      value: '—',
      hint: 'Rotas cadastradas',
      link: '/lista-rotas',
    },
    {
      label: 'Setores',
      value: '—',
      hint: 'Setores distintos',
      link: '/maquina.page',
    },
  ];

  private subMaquinas?: Subscription;
  private subRotas?: Subscription;

  private firebaseService = inject(FirebaseService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.carregarMaquinas();
    this.carregarRotas();
  }

  ngOnDestroy(): void {
    this.subMaquinas?.unsubscribe();
    this.subRotas?.unsubscribe();
  }

  private carregarMaquinas(): void {
    this.subMaquinas = this.firebaseService.getMaquina().subscribe({
      next: (maquinas) => {
        const total = maquinas.length;

        const criticas = maquinas.filter(
          (m) => !!m.status
        ).length;

        const setores = new Set(
          maquinas
            .map((m) => m.setor)
            .filter((s) => !!s?.trim())
        ).size;

        this.stats[0].value = total;
        this.stats[1].value = criticas;
        this.stats[3].value = setores;

        this.kicker =
          `Planta Norte · ${new Date().toLocaleDateString('pt-BR')}`;

        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error(err);
        this.erro = 'Erro ao carregar máquinas.';
      },
    });
  }

  private carregarRotas(): void {
    this.subRotas = this.firebaseService.getRotas().subscribe({
      next: (rotas) => {
        this.rotas = rotas ?? [];

        this.stats[2].value = this.rotas.length;

        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error(err);
        this.erro = 'Erro ao carregar rotas.';
      },
      complete: () => {
        this.carregando = false;
      },
    });
  }

  progresso(rota: Rota): number {
    const total = rota.stops?.length ?? 0;

    if (!total) return 0;

    const done = rota.stops.filter(
      (s) => s.concluido
    ).length;

    return Math.round((done / total) * 100);
  }

  doneCount(rota: Rota): number {
    return rota.stops?.filter(
      (s) => s.concluido
    ).length ?? 0;
  }

  rotuloStatus(status: string): string {
    return STATUS_LABEL[status] || status;
  }

  rotuloJulgamento(valor: string): string {
    return JULGAMENTO_LABEL[valor] || valor;
  }

  abrir(link: string): void {
    if (link) {
      void this.router.navigateByUrl(link);
    }
  }

  abrirExecucao(id: string): void {
    void this.router.navigate(['/execucao'], {
      queryParams: { id },
    });
  }
}