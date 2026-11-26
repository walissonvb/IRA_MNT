import { Component, OnInit, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Location } from '@angular/common';
import { CommonModule } from '@angular/common';
import {
  FormsModule,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
  AbstractControl,
} from '@angular/forms';
import { Firestore, doc, serverTimestamp, updateDoc } from '@angular/fire/firestore';
import { ModalController } from '@ionic/angular';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonRadio,
  IonRadioGroup,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  IonList,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeCircleOutline, searchOutline, chevronDownOutline } from 'ionicons/icons';

import { FirebaseService } from '../../services/firebase.service';
import {
  Maquina,
  Peca,
  PecaCatalogo,
  CATALOGO_PECAS,
  TipoPeca,
} from '../../models';

@Component({
  selector: 'app-arvore.page',
  templateUrl: './arvore.page.html',
  styleUrls: ['./arvore.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonSearchbar,
    IonItem,
    IonInput,
    IonRadioGroup,
    IonRadio,
    IonSelect,
    IonSelectOption,
    IonList,
  ],
})
export class ArvorePage implements OnInit {
  private fb = inject(FormBuilder);
  private firebaseService = inject(FirebaseService);
  private firestore = inject(Firestore);
  private modal = inject(ModalController);
  private location = inject(Location);
  private destroyRef = inject(DestroyRef);

  /** true = escolhe a máquina. false = formulário da peça. */
  showForm = true;
  mostrarBusca = false;
  termo = '';
  carregando = true;
  salvando = false;
  erro = '';
  tentou = false;
  maquinaId = '';
  maquinas: Maquina[] = [];

  // ---------- Autocomplete / Catálogo ----------
  sugestoes: PecaCatalogo[] = [];
  mostrarSugestoes = false;
  mostrarLubrificante = false;

  /** Lista simples de nomes (para busca rápida) */
  private get listaNomes(): string[] {
    return CATALOGO_PECAS.map((p) => p.nome);
  }

  // ---------- Validadores ----------
  private obrigatorio(min: number, max: number) {
    return (control: AbstractControl): ValidationErrors | null => {
      const valor = String(control.value ?? '').trim();
      if (!valor) return { required: true };
      if (valor.length < min) return { minlength: { requiredLength: min } };
      if (valor.length > max) return { maxlength: { requiredLength: max } };
      return null;
    };
  }

  private opcional(max: number) {
    return (control: AbstractControl): ValidationErrors | null => {
      const valor = String(control.value ?? '').trim();
      if (valor.length > max) return { maxlength: { requiredLength: max } };
      return null;
    };
  }

  private nomeUnico = (control: AbstractControl): ValidationErrors | null => {
    const nome = String(control.value ?? '').trim().toLowerCase();
    if (!nome) return null;
    const existe = this.pecasAtuais().some(
      (p) => p.nome.trim().toLowerCase() === nome,
    );
    return existe ? { duplicado: true } : null;
  };

  private codigoUnico = (control: AbstractControl): ValidationErrors | null => {
    const codigo = String(control.value ?? '').trim().toLowerCase();
    if (!codigo) return null;
    return this.codigoJaUsado(codigo) ? { duplicado: true } : null;
  };

  form = this.fb.nonNullable.group({
    maquina: ['', Validators.required],
    tipoLubrificante: ['', Validators.required],
    lubrificacao: [false],
    tipo: ['', Validators.required],
    nome: ['', [this.obrigatorio(2, 60), this.nomeUnico]],
    arvore: ['', [Validators.required, this.codigoUnico]],
    codigoFabricante: ['', [this.opcional(40), this.codigoUnico]],
    dimensoes: ['', this.opcional(80)],
    inspecao: ['', Validators.required],
  });

  constructor() {
    addIcons({ searchOutline, closeCircleOutline, chevronDownOutline });
  }

  ngOnInit(): void {
    this.firebaseService
      .getMaquina()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lista) => {
        this.maquinas = lista;
        this.carregando = false;
      });
  }

  // ---------- Lista de máquinas ----------
  get visiveis(): Maquina[] {
    const q = this.termo.trim().toLowerCase();
    if (!q) return this.maquinas;
    return this.maquinas.filter((m) =>
      `${m.tag} ${m.nome} ${m.setor}`.toLowerCase().includes(q),
    );
  }

  pesquisar(): void {
    this.mostrarBusca = !this.mostrarBusca;
    if (!this.mostrarBusca) this.termo = '';
  }

  async fecharModal(): Promise<void> {
    const topo = await this.modal.getTop();
    if (topo) {
      await this.modal.dismiss();
      return;
    }
    this.location.back();
  }

  /** Abre o formulário já com o nome da máquina e a próxima numeração. */
  toggleForm(id: string, nome: string): void {
    const maquina = this.maquinas.find((m) => m.id === id);
    const proxima = (maquina?.pecas?.length ?? 0) + 1;

    this.maquinaId = id;
    this.erro = '';
    this.tentou = false;
    this.mostrarSugestoes = false;
    this.sugestoes = [];

    this.form.reset({
      maquina: maquina ? `${maquina.tag} · ${nome}` : nome,
      tipoLubrificante: '',
      lubrificacao: false,
      tipo: '',
      nome: '',
      arvore: `${maquina?.tag ?? 'MAQ'}-${String(proxima).padStart(2, '0')}`,
      codigoFabricante: '',
      dimensoes: '',
      inspecao: '',
    });

    this.showForm = false;
  }

  voltarLista(): void {
    this.showForm = true;
    this.erro = '';
    this.tentou = false;
    this.mostrarSugestoes = false;
    this.sugestoes = [];
  }

  // ---------- Validação visual ----------
  tocar(campo: keyof typeof this.form.controls): void {
    this.form.controls[campo].markAsTouched();
    if (this.form.valid) this.erro = '';
  }

  invalido(campo: keyof typeof this.form.controls): boolean {
    const controle = this.form.controls[campo];
    return controle.invalid && (controle.touched || this.tentou);
  }

  mensagem(campo: keyof typeof this.form.controls): string {
    if (!this.invalido(campo)) return '';
    const erros = this.form.controls[campo].errors ?? {};
    if (erros['required']) return 'Obrigatório.';
    if (erros['minlength'])
      return `Mínimo de ${erros['minlength'].requiredLength} caracteres.`;
    if (erros['maxlength'])
      return `Máximo de ${erros['maxlength'].requiredLength} caracteres.`;
    if (erros['duplicado']) {
      return campo === 'nome'
        ? 'Já existe uma peça com esse nome nesta máquina.'
        : 'Este código já está nesta máquina.';
    }
    return 'Valor inválido.';
  }

  // ---------- Autocomplete + sugestão de tipo/inspeção ----------
  filtrarNomes(event: any): void {
    const valor = (event.detail?.value || '').toLowerCase().trim();
    this.mostrarSugestoes = valor.length > 0;

    this.sugestoes = valor
      ? CATALOGO_PECAS.filter((p) =>
          p.nome.toLowerCase().startsWith(valor),
        )
      : [];
  }

  selecionarNome(peca: PecaCatalogo): void {
    this.form.patchValue({
      nome: peca.nome,
      tipo: peca.tipo,
    });

    // Tenta preencher a inspeção com a primeira técnica sugerida que faça sentido no seu radio atual
    const inspecaoSugerida = this.mapearInspecao(peca.tecnicasSugeridas);
    if (inspecaoSugerida && !this.form.get('inspecao')?.value) {
      this.form.patchValue({ inspecao: inspecaoSugerida });
    }

    this.mostrarSugestoes = false;
    this.sugestoes = [];
    this.tocar('nome');
    this.tocar('tipo');
  }

  /** Abre a lista completa de peças do catálogo */
  abrirListaCompleta(): void {
    this.sugestoes = [...CATALOGO_PECAS];
    this.mostrarSugestoes = true;
  }

  /**
   * Mapeia as técnicas sugeridas do catálogo para o valor do radio "inspecao".
   * Ajuste conforme os valores reais que você usa no HTML.
   */
  private mapearInspecao(tecnicas: string[]): string | null {
    const mapa: Record<string, string> = {
      Vibração: 'Vibração',
      Temperatura: 'Temperatura',
      Sensitiva: 'Sensitiva',
      Espessura: 'Espessura',
      // adicione outras se tiver
    };

    for (const t of tecnicas) {
      if (mapa[t]) return mapa[t];
    }
    return null;
  }

  // ---------- Salvar ----------
  async enviando(): Promise<void> {
    this.tentou = true;
    this.form.markAllAsTouched();

    if (this.salvando) return;
    if (this.form.invalid || !this.maquinaId) {
      this.erro = 'Revise os campos marcados.';
      return;
    }

    this.salvando = true;
    this.erro = '';

    const valor = this.form.getRawValue();
    const maquina = this.maquinas.find((m) => m.id === this.maquinaId);

    const peca: Peca = {
      id: `pc-${Date.now()}`,
      nome: valor.nome.trim(),
      codigo: (valor.codigoFabricante || valor.arvore).trim(),
      qtdMinima: 0,
      qtdAtual: 1,
      unidade: 'un',
     tipoLubrificante : valor.tipoLubrificante,
     lubrificacao: valor.lubrificacao,
      tipo: valor.tipo,
      arvore: valor.arvore,
      codigoFabricante: valor.codigoFabricante.trim(),
      dimensoes: valor.dimensoes.trim(),
      inspecao: valor.inspecao,
    };

    try {
      await updateDoc(doc(this.firestore, 'maquina', this.maquinaId), {
        pecas: [...(maquina?.pecas ?? []), peca],
        atualizadoEm: serverTimestamp(),
      });
      this.showForm = true;
      this.tentou = false;
    } catch (err) {
      this.erro =
        err instanceof Error
          ? err.message
          : 'Não foi possível cadastrar a peça.';
    } finally {
      this.salvando = false;
    }
  }

  // ---------- Helpers privados ----------
  private pecasAtuais(): Peca[] {
    return this.maquinas.find((m) => m.id === this.maquinaId)?.pecas ?? [];
  }

  private codigoJaUsado(codigo: string): boolean {
    return this.pecasAtuais().some((peca) => {
      const usados = [peca.codigo, peca.arvore, peca.codigoFabricante];
      return usados.some(
        (item) => (item || '').trim().toLowerCase() === codigo.toLowerCase(),
      );
    });
  }
  get pecaMecanica(): boolean {
  const nome = this.form.get('nome')?.value;

  const peca = CATALOGO_PECAS.find(
    p => p.nome === nome
  );

  return peca?.tipo === 'Mecânica';
}
}