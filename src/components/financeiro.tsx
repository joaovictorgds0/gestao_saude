import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { Botao, Campo, Chip, cor } from './ui';

const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const br = (d: string) => d.split('-').reverse().join('/');
const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const cartao = { backgroundColor: '#142628', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: cor.linha } as const;
const linha = { flexDirection: 'row', alignItems: 'center', gap: 10 } as const;
const mascara = (v: string) => v.replace(/\D/g, '').slice(0, 8).replace(/(\d{2})(\d)/, '$1/$2').replace(/(\/\d{2})(\d)/, '$1/$2');

export default function Financeiro() {
  const [mes, setMes] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [clinica, setClinica] = useState('');
  const [pacientes, setPacientes] = useState<any[]>([]);
  const [lista, setLista] = useState<any[]>([]);
  const [f, setF] = useState<any>({ kind: 'receita' });
  const [filtro, setFiltro] = useState('Do mês');
  const [novo, setNovo] = useState(false);
  const [aviso, setAviso] = useState('');
  const chave = `${mes.getFullYear()}-${String(mes.getMonth() + 1).padStart(2, '0')}`;
  const fim = `${chave}-${new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()}`;

  async function carregar() {
    const { data, error } = await supabase.from('payments').select('*, patients(full_name)')
      .or(`and(due_date.gte.${chave}-01,due_date.lte.${fim}),paid.eq.false,sessions.gt.0,and(paid_at.gte.${chave}-01,paid_at.lte.${fim})`).order('due_date');
    if (error) setAviso(error.message);
    else setLista(data);
  }
  useEffect(() => { carregar(); }, [chave]);
  useEffect(() => {
    supabase.from('members').select('clinic_id').eq('role', 'admin').limit(1).single()
      .then(({ data }) => setClinica(data?.clinic_id || ''));
    supabase.from('patients').select('id, full_name').eq('archived', false).order('full_name')
      .then(({ data }) => setPacientes(data || []));
  }, []);

  const dataRef = (x: any) => (x.paid ? x.paid_at || x.due_date : x.due_date);
  const doMes = lista.filter((x) => dataRef(x).startsWith(chave));
  const soma = (l: any[], kind: string, paid: boolean) =>
    l.filter((x) => x.kind === kind && x.paid === paid).reduce((t, x) => t + Number(x.amount), 0);
  const recebido = soma(doMes, 'receita', true);
  const gasto = soma(doMes, 'despesa', true);
  const visiveis = filtro === 'Do mês' ? doMes : lista.filter((x) => (filtro === 'Pendentes' ? !x.paid : x.sessions > 0));

  async function salvar() {
    const valor = Number((f.valor || '').replace(/\./g, '').replace(',', '.'));
    const d = (f.data || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!clinica || !f.desc?.trim() || !(valor > 0) || !d) return setAviso('Preencha descrição, valor e data.');
    const { error } = await supabase.from('payments').insert({
      clinic_id: clinica, kind: f.kind, description: f.desc.trim(), amount: valor,
      due_date: `${d[3]}-${d[2]}-${d[1]}`, patient_id: f.paciente || null, sessions: parseInt(f.sessoes, 10) || 0,
    });
    if (error) return setAviso(error.message);
    setF({ kind: 'receita' }); setNovo(false); setAviso('');
    carregar();
  }

  async function mudar(id: string, campos: object) {
    const { error } = await supabase.from('payments').update(campos).eq('id', id);
    if (error) setAviso(error.message);
    else carregar();
  }

  function apagar(id: string) {
    Alert.alert('Apagar lançamento?', '', [{ text: 'Voltar' }, { text: 'Apagar', style: 'destructive', onPress: async () => {
      const { error } = await supabase.from('payments').delete().eq('id', id);
      if (error) setAviso(error.message);
      carregar();
    } }]);
  }

  async function pdf() {
    const limpar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const itens = doMes.map((x) => `<tr><td>${br(x.due_date)}</td><td>${limpar(x.description)}</td><td>${x.kind}</td><td>${reais(Number(x.amount))}</td><td>${x.paid ? 'pago' : 'pendente'}</td></tr>`).join('');
    const { uri } = await Print.printToFileAsync({ html: `<meta charset="utf-8"><body style="font-family:sans-serif;color:#17201F">
      <h1 style="color:#2F6B63">Relatório financeiro ${br(chave)}</h1>
      <p><b>Recebido:</b> ${reais(recebido)}<br><b>Despesas pagas:</b> ${reais(gasto)}<br><b>Saldo:</b> ${reais(recebido - gasto)}</p>
      <table width="100%" cellpadding="6" border="1" style="border-collapse:collapse">${itens}</table></body>` });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
  }

  const mover = (n: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));
  const chips = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;

  if (novo) return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
      <Text style={{ fontSize: 24, fontWeight: '800', color: cor.tinta }}>Novo lançamento</Text>
      <View style={chips}>
        <Chip titulo="Receita" ativo={f.kind === 'receita'} onPress={() => setF({ ...f, kind: 'receita' })} />
        <Chip titulo="Despesa" ativo={f.kind === 'despesa'} onPress={() => setF({ ...f, kind: 'despesa', paciente: null, sessoes: '' })} />
      </View>
      <Campo rotulo="Descrição" value={f.desc || ''} onChangeText={(v) => setF({ ...f, desc: v })} />
      <Campo rotulo="Valor (R$)" placeholder="0,00" keyboardType="decimal-pad" value={f.valor || ''} onChangeText={(v) => setF({ ...f, valor: v })} />
      <Campo rotulo="Vencimento" placeholder="DD/MM/AAAA" keyboardType="number-pad" value={f.data || ''} onChangeText={(v) => setF({ ...f, data: mascara(v) })} />
      {f.kind === 'receita' && (
        <>
          <Text style={{ color: cor.tinta }}>Paciente (opcional)</Text>
          <View style={chips}>
            {pacientes.map((p) => <Chip key={p.id} titulo={p.full_name} ativo={f.paciente === p.id} onPress={() => setF({ ...f, paciente: f.paciente === p.id ? null : p.id })} />)}
          </View>
          <Campo rotulo="Sessões do pacote (opcional)" keyboardType="number-pad" value={f.sessoes || ''} onChangeText={(v) => setF({ ...f, sessoes: v })} />
        </>
      )}
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
      <Botao titulo="Salvar lançamento" onPress={salvar} />
      <Pressable onPress={() => { setNovo(false); setAviso(''); }}><Text style={{ textAlign: 'center', color: cor.cinza, padding: 8 }}>Cancelar</Text></Pressable>
    </ScrollView>
  );

  return (
    <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
      <View style={[linha, { justifyContent: 'space-between' }]}>
        <Pressable onPress={() => mover(-1)}><Ionicons name="chevron-back" size={24} color={cor.tinta} /></Pressable>
        <Text style={{ fontSize: 18, fontWeight: '700', color: cor.tinta }}>{meses[mes.getMonth()]} {mes.getFullYear()}</Text>
        <Pressable onPress={() => mover(1)}><Ionicons name="chevron-forward" size={24} color={cor.tinta} /></Pressable>
      </View>
      <View style={{ backgroundColor: cor.verde, borderRadius: 20, padding: 20, gap: 4 }}>
        <Text style={{ color: '#1F3D3E' }}>Saldo do mês</Text>
        <Text style={{ color: '#0B1517', fontSize: 34, fontWeight: '800' }}>{reais(recebido - gasto)}</Text>
      </View>
      {[[['Recebido', recebido, '#5ED48F'], ['Despesas', gasto, '#FF8A8A']],
        [['A receber', soma(lista, 'receita', false), '#FFB27A'], ['A pagar', soma(lista, 'despesa', false), '#FFB27A']]].map((par, i) => (
        <View key={i} style={linha}>
          {par.map(([r, v, c]) => (
            <View key={r as string} style={[cartao, { flex: 1 }]}>
              <Text style={{ color: cor.cinza, fontSize: 12 }}>{r}</Text>
              <Text style={{ color: c as string, fontSize: 18, fontWeight: '800' }}>{reais(v as number)}</Text>
            </View>
          ))}
        </View>
      ))}
      <Botao titulo="+ Novo lançamento" onPress={() => setNovo(true)} />
      <Pressable onPress={() => pdf().catch((e) => setAviso(e.message))} style={[linha, { justifyContent: 'center', padding: 6 }]}>
        <Ionicons name="document-text-outline" size={20} color={cor.verde} />
        <Text style={{ color: cor.verde, fontWeight: '600' }}>Relatório em PDF</Text>
      </Pressable>
      <View style={chips}>
        {['Do mês', 'Pendentes', 'Pacotes'].map((t) => <Chip key={t} titulo={t} ativo={t === filtro} onPress={() => setFiltro(t)} />)}
      </View>
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
      {!visiveis.length && <Text style={{ color: cor.cinza, textAlign: 'center', padding: 16 }}>Nenhum lançamento aqui.</Text>}
      {visiveis.map((x) => (
        <Pressable key={x.id} onLongPress={() => apagar(x.id)} style={[cartao, { gap: 10 }]}>
          <View style={linha}>
            <Ionicons name={x.kind === 'receita' ? 'arrow-down-circle' : 'arrow-up-circle'} size={34} color={x.kind === 'receita' ? '#5ED48F' : '#FF8A8A'} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: cor.tinta }}>{x.description}</Text>
              <Text style={{ color: cor.cinza, fontSize: 12 }}>{[br(x.due_date), x.patients?.full_name].filter(Boolean).join(' · ')}</Text>
            </View>
            <Text style={{ fontWeight: '800', color: cor.tinta }}>{reais(Number(x.amount))}</Text>
          </View>
          <View style={chips}>
            <Chip titulo={x.paid ? 'Pago' : 'Marcar como pago'} ativo={x.paid} onPress={() => mudar(x.id, { paid: !x.paid, paid_at: x.paid ? null : new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) })} />
            {x.sessions > 0 && <Chip titulo={`Sessão ${x.used}/${x.sessions}  +1`} ativo={false} onPress={x.used < x.sessions ? () => mudar(x.id, { used: x.used + 1 }) : undefined} />}
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}
