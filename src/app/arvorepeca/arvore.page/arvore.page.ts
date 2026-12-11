import { Component, OnInit, DestroyRef, inject, ChangeDetectorRef } from '@angular/core';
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
import { IonCheckbox, ModalController } from '@ionic/angular';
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
  TecnicaPreditiva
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
    IonCheckbox,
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

 tecnicas: TecnicaPreditiva[] = [];
  selecionadas = new Set<string>()
  private cdr = inject(ChangeDetectorRef);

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
    tipoLubrificante: [''],
    lubrificacao: [false],
    tipo: ['', Validators.required],
    nome: ['', [this.obrigatorio(2, 60), this.nomeUnico]],
    arvore: ['', [Validators.required, this.codigoUnico]],
    codigoFabricante: ['', [this.opcional(40), this.codigoUnico]],
    dimensoes: ['', this.opcional(80)],
inspecao: this.fb.nonNullable.control<string[]>([]),
  });

  constructor() {
    addIcons({ searchOutline, closeCircleOutline, chevronDownOutline });
  }

  ngOnInit(): void {
    this.carregarTecnicas();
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
      inspecao: [] 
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
  if (inspecaoSugerida) {
  this.form.patchValue({
    inspecao: [inspecaoSugerida]
  });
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
  console.log('==============================');
  console.log('INICIO ENVIO');
  console.log('==============================');

  this.tentou = true;
  this.form.markAllAsTouched();

  console.log('Form válido?', this.form.valid);
  console.log('Máquina selecionada?', this.maquinaId);

  if (this.salvando) {
    console.log('Já existe um salvamento em andamento.');
    return;
  }

  if (this.form.invalid || !this.maquinaId) {
    console.log('FORM INVÁLIDO');
    console.log('Erros:', this.form.errors);

    Object.keys(this.form.controls).forEach((campo) => {
      const controle = this.form.get(campo);

      console.log(`Campo: ${campo}`);
      console.log('Valor:', controle?.value);
      console.log('Válido:', controle?.valid);
      console.log('Erros:', controle?.errors);
    });

    this.erro = 'Revise os campos marcados.';
    return;
  }

  this.salvando = true;
  this.erro = '';

  const valor = this.form.getRawValue();

  console.log('==============================');
  console.log('FORM GETRAWVALUE');
  console.log(valor);
  console.log('==============================');

  console.log('INSPECAO DO FORM');
  console.log(valor.inspecao);
  console.log('É array?', Array.isArray(valor.inspecao));

  const maquina = this.maquinas.find(
    (m) => m.id === this.maquinaId
  );

  console.log('MÁQUINA');
  console.log(maquina);

  const peca: Peca = {
    id: `pc-${Date.now()}`,
    nome: valor.nome.trim(),
    codigo: (valor.codigoFabricante || valor.arvore).trim(),
    qtdMinima: 0,
    qtdAtual: 1,
    unidade: 'un',
 tipoLubrificante:
    valor.lubrificacao
      ? valor.tipoLubrificante.trim()
      : 'Não aplicado',
    lubrificacao: valor.lubrificacao,
    tipo: valor.tipo,
    arvore: valor.arvore,
    codigoFabricante: valor.codigoFabricante.trim(),
    dimensoes: valor.dimensoes.trim(),

    // TROQUE ESTA LINHA SOMENTE PARA TESTE
    inspecao: valor.inspecao,
  };

  console.log('==============================');
  console.log('OBJETO PECA');
  console.dir(peca, { depth: null });
  console.log('==============================');

  console.log('PECA INSPECAO');
  console.log(peca.inspecao);
  console.log('É array?', Array.isArray(peca.inspecao));

  const dados = {
    pecas: [...(maquina?.pecas ?? []), peca],
    atualizadoEm: serverTimestamp(),
  };

  console.log('==============================');
  console.log('DADOS FIREBASE');
  console.dir(dados, { depth: null });
  console.log('==============================');

  try {
    console.log('INICIANDO updateDoc');

    await updateDoc(
      doc(this.firestore, 'maquina', this.maquinaId),
      dados
    );

    console.log('✅ SALVO COM SUCESSO');

    this.showForm = true;
    this.cdr.detectChanges();
    this.tentou = false;

  } catch (err) {

    console.error('❌ ERRO FIREBASE');
    console.error(err);

    this.erro =
      err instanceof Error
        ? err.message
        : 'Não foi possível cadastrar a peça.';

  } finally {

    console.log('FINALIZANDO ENVIO');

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
isTecnicaSelecionada(id: string): boolean {
  return this.selecionadas.has(id);
}

toggleTecnica(id: string): void {
  if (this.selecionadas.has(id)) {
    this.selecionadas.delete(id);
  } else {
    this.selecionadas.add(id);
  }

  this.selecionadas = new Set(this.selecionadas);

  // atualiza o formulário
  this.form.patchValue({
    inspecao: [...this.selecionadas],
  });

  this.tocar('inspecao');
}

}