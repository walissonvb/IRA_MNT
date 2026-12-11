import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import {
  IonContent,
  IonIcon,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonBadge,
  IonGrid,
  IonRow,
  IonCol,
  IonChip,
  IonButton,
  IonItem,
  IonInput,
  IonSpinner,


} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  constructOutline, warningOutline, addOutline, gitNetworkOutline, chevronBackOutline } from 'ionicons/icons';
import { AppHeaderComponent } from '../app-header/app-header.component';
import { Maquina, StatCard } from '../models';
import { FirebaseService } from '../services/firebase.service';
import { CommonModule } from '@angular/common';
import { CarrocelComponent } from '../carrocel/carrocel.component';
import { firstValueFrom } from 'rxjs';
import { MachineCardComponent } from '../machine-card/machine-card.component';
import { Router } from '@angular/router';
import { FormsModule,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
  AbstractControl, } from '@angular/forms';

@Component({
  standalone: true,
  selector: 'app-maquina.page',
  templateUrl: './maquina.page.page.html',
  styleUrls: ['./maquina.page.page.scss'],
  imports: [

    IonSpinner,
    IonInput,
    IonItem,
    ReactiveFormsModule,
    FormsModule,
    IonContent,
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
    IonButton,
    IonIcon,
    AppHeaderComponent,
    CarrocelComponent,
    MachineCardComponent
  ]
})
export class MaquinaPagePage implements OnInit {
  maquinas: Maquina[] = [];
  expandida: string | null = null;

  carregando = true;
  statsCarregados = false;

  stats: StatCard[] = [];
  cadastroMaquina = false;

  private cdr = inject(ChangeDetectorRef);
  private firebaseService = inject(FirebaseService);
  private router = inject(Router);
  private fb = inject(FormBuilder);

  form = this.fb.nonNullable.group({
    tag: ['', Validators.required],
    nome: ['', Validators.required],
    setor: ['', Validators.required],
    descricao: [''],
    local: [''],
    fabricante: [''],
    modelo: [''],
    patrimonio: [''],
    ativa: [true]
  });
  tentou = false;
  salvando = false;
  erro = ''


  constructor() {
    addIcons({addOutline,gitNetworkOutline,chevronBackOutline,constructOutline,warningOutline});
  }

  ngOnInit(): void {
    this.carregarMaquinas();
  }

  async carregarMaquinas(): Promise<void> {

    try {

      this.carregando = true;
      this.statsCarregados = false;

      const maquinas = await firstValueFrom(
        this.firebaseService.getMaquina()
      );

      this.maquinas = maquinas ?? [];

      this.stats = [
        {
          label: 'Máquinas',
          value: this.maquinas.length,
          hint: 'Total cadastrado',
          link: '/maquina'
        },
        {
          label: 'Críticas',
          value: this.maquinas.filter(
            m => m.status?.toLowerCase() === 'critico'
          ).length,
          hint: 'Prioridade alta',
          link: '/maquina'
        },
        {
          label: 'Com local',
          value: this.maquinas.filter(
            m => !!m.local?.trim()
          ).length,
          hint: 'Local preenchido',
          link: '/maquina'
        },
        {
          label: 'Setores',
          value: new Set(
            this.maquinas
              .map(m => m.setor)
              .filter(Boolean)
          ).size,
          hint: 'Setores distintos',
          link: '/maquina'
        }
      ];

      this.statsCarregados = true;
      this.cdr.detectChanges();

    } catch (erro) {

      console.error(erro);

    } finally {

      this.carregando = false;

    }
  }

arvorePeca(){
  this.router.navigate(['/arvore.page']);
}

  toggle(id: string): void {
    this.expandida =
      this.expandida === id
        ? null
        : id;
  }
  getStatusColor(status: string): string {
    switch (status?.toLowerCase()) {
      case 'critico':
        return 'danger';

      case 'atencao':
        return 'warning';

      case 'normal':
        return 'success';

      default:
        return 'medium';
    }
  }

  isOverdue(data: any): boolean {
    return new Date(data).getTime() < Date.now();
  }

  editar(maquina: Maquina): void {
    console.log('Editar', maquina);
  }

  excluir(id: string): void {
    console.log('Excluir', id);
  }
  cadastroOpen(): void {
    this.cadastroMaquina = true;
  }
  invalido(campo: keyof typeof this.form.controls): boolean {
    const controle = this.form.controls[campo];
    return controle.invalid && (controle.touched || this.tentou);
  }
async enviando(): Promise<void> {

  this.tentou = true;
  this.form.markAllAsTouched();

  if (this.salvando) return;

  if (this.form.invalid) {
    this.erro = 'Revise os campos marcados.';
    return;
  }

  this.salvando = true;
  this.erro = '';

  const valor = this.form.getRawValue();

  const maquina: Maquina = {
    id: `maq-${Date.now()}`,
    nome: valor.nome.trim(),
    setor: valor.setor.trim(),
    tag: valor.tag.trim().toUpperCase(),
    descricao: valor.descricao.trim(),
    local: valor.local.trim(),
    fabricante: valor.fabricante.trim(),
    modelo: valor.modelo.trim(),
    patrimonio: valor.patrimonio.trim(),
    ativa: valor.ativa,
    pecas: []
  };

  try {

await this.firebaseService.salvarMaquina(maquina);


    this.form.reset();

    this.cadastroMaquina = false;
    this.tentou = false;

  } catch (err) {

    this.erro =
      err instanceof Error
        ? err.message
        : 'Não foi possível cadastrar a máquina.';

  } finally {

    this.salvando = false;

  }

}  
  cadastroClose(){
    
  }
}
