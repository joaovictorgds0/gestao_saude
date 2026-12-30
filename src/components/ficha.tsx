import Evolucao from './evolucao';
import { Campo, cor } from './ui';
import { Ionicons } from '@expo/vector-icons';
import { convidar } from './paciente';
import Treino from './treino';
import Prontuario from './prontuario';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';

const campos = [
  ['cep', 'CEP'], ['street', 'Rua'], ['number', 'Número'], ['complement', 'Complemento'],
  ['district', 'Bairro'], ['city', 'Cidade'], ['state', 'UF'],
  ['access_notes', 'Observações de acesso ao domicílio'],
];

const mascaraCep = (t: string) => t.replace(/\D/g, '').slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2');

export default function Ficha({ id, onVoltar }: { id: string; onVoltar: () => void }) {
  const [p, setP] = useState<any>(null);
  const [alertas, setAlertas] = useState<{ id: string; note: string }[]>([]);
  const [alerta, setAlerta] = useState('');
  const [aviso, setAviso] = useState('');
  const [evol, setEvol] = useState(false);
  const [pront, setPront] = useState(false);
  const [treino, setTreino] = useState(false);

  async function carregarAlertas() {
    const { data, error } = await supabase.from('patient_notes')
      .select('id, note').eq('patient_id', id).eq('is_alert', true).order('created_at');
    if (error) setAviso(error.message);
    else setAlertas(data);
  }

  useEffect(() => {
    supabase.from('patients').select('*').eq('id', id).single().then(({ data, error }) => {
      if (error) setAviso(error.message);
      else setP(data);
    });
    carregarAlertas();
  }, [id]);

  async function buscarCep() {
    const cep = (p.cep || '').replace(/\D/g, '');
    if (cep.length !== 8) return setAviso('O CEP precisa ter 8 números.');
    try {
      const d = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json();
      if (d.erro) return setAviso('CEP não encontrado.');
      setP({ ...p, street: d.logradouro, district: d.bairro, city: d.localidade, state: d.uf });
      setAviso('');
    } catch {
      setAviso('Não foi possível buscar o CEP.');
    }
  }

  async function salvar() {
    const dados: any = { home_care: p.home_care };
    campos.forEach(([c]) => { dados[c] = p[c]?.trim() || null; });
    const { error } = await supabase.from('patients').update(dados).eq('id', id);
    setAviso(error ? error.message : 'Ficha salva.');
  }

  async function addAlerta() {
    if (!alerta.trim()) return;
    const { error } = await supabase.from('patient_notes')
      .insert({ patient_id: id, note: alerta.trim(), is_alert: true });
    if (error) return setAviso(error.message);
    setAlerta('');
    carregarAlertas();
  }

  function rota(app: 'google' | 'waze') {
    if (!p.street || !p.city) return setAviso('Preencha pelo menos a rua e a cidade.');
    const destino = encodeURIComponent(
      [p.street, p.number, p.district, p.city, p.state, p.cep].filter(Boolean).join(', '));
    Linking.openURL(app === 'waze'
      ? `https://waze.com/ul?q=${destino}&navigate=yes`
      : `https://www.google.com/maps/dir/?api=1&destination=${destino}`);
  }

  function excluir() {
    Alert.alert('Excluir paciente', 'Ele sairá da lista e as consultas futuras serão canceladas.', [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => {
        const a = await supabase.from('appointments').update({ status: 'cancelado' })
          .eq('patient_id', id).in('status', ['agendado', 'confirmado'])
          .gte('starts_at', new Date().toISOString());
        if (a.error) return setAviso(a.error.message);
        const { error } = await supabase.from('patients').update({ archived: true }).eq('id', id);
        if (error) return setAviso(error.message);
        onVoltar();
      } },
    ]);
  }

  if (pront) return <Prontuario id={id} onVoltar={() => setPront(false)} />;

  if (treino) return <Treino id={id} onVoltar={() => setTreino(false)} />;

  if (evol) return (
    <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
      <Evolucao id={id} />
      <Pressable onPress={() => setEvol(false)}><Text style={{ textAlign: 'center', padding: 12 }}>Voltar para a ficha</Text></Pressable>
    </ScrollView>
  );

  const botao = (titulo: string, acao: () => void) => (
    <Pressable style={[s.botao, (titulo.startsWith('Rota') || titulo === 'Voltar') && s.secundario]} onPress={acao}>
      <Text style={[s.botaoTexto, (titulo.startsWith('Rota') || titulo === 'Voltar') && s.secundarioTexto]}>{titulo}</Text>
    </Pressable>
  );

  if (!p) return (
    <View style={{ gap: 12 }}>
      <Text style={{ color: cor.cinza }}>{aviso || 'Carregando...'}</Text>
      <Pressable onPress={onVoltar}><Text style={{ color: cor.verde }}>Voltar</Text></Pressable>
    </View>
  );

  const cartao = { backgroundColor: '#142628', borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: cor.linha } as const;
  const secao = { fontSize: 16, fontWeight: '700', color: cor.tinta } as const;
  const iniciais = p.full_name.split(' ').slice(0, 2).map((n: string) => n[0]).join('').toUpperCase();
  const acoes: [string, any, () => void][] = [
    ['Prontuário', 'document-text-outline', () => setPront(true)],
    ['Evolução', 'trending-up-outline', () => setEvol(true)],
    ['Treino', 'barbell-outline', () => setTreino(true)],
    ['Convidar', 'person-add-outline', () => convidar(id, setAviso)],
    ['Google Maps', 'map-outline', () => rota('google')],
    ['Waze', 'navigate-outline', () => rota('waze')],
  ];
  const entrada = (c: string, rotulo: string, flex = 1) => (
    <View style={{ flex }}>
      <Campo rotulo={rotulo} value={p[c] || ''}
        keyboardType={c === 'cep' ? 'number-pad' : c === 'number' ? 'numbers-and-punctuation' : 'default'}
        maxLength={c === 'cep' ? 9 : c === 'state' ? 2 : undefined}
        autoCapitalize={c === 'state' ? 'characters' : 'sentences'}
        onChangeText={(v) => setP({ ...p, [c]: c === 'cep' ? mascaraCep(v) : v })} />
    </View>
  );
  const par = { flexDirection: 'row', gap: 10 } as const;

  return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 30 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
      <Pressable onPress={onVoltar} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Ionicons name="chevron-back" size={22} color={cor.verde} />
        <Text style={{ color: cor.verde, fontWeight: '600' }}>Pacientes</Text>
      </Pressable>
      <View style={{ backgroundColor: cor.verde, borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: '#142628', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: cor.verde, fontSize: 20, fontWeight: '800' }}>{iniciais}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: '#0B1517', fontSize: 20, fontWeight: '800' }}>{p.full_name}</Text>
          <Text style={{ color: '#1F3D3E' }}>{p.phone || 'Sem telefone'}</Text>
          {!!p.birth_date && <Text style={{ color: '#1F3D3E' }}>Nasc. {p.birth_date.split('-').reverse().join('/')}</Text>}
        </View>
      </View>
      {!!aviso && <Text style={{ color: '#FFB27A', textAlign: 'center' }}>{aviso}</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {acoes.map(([titulo, icone, acao]) => (
          <Pressable key={titulo} onPress={acao} style={[cartao, { width: '31%', alignItems: 'center', gap: 6, paddingHorizontal: 4 }]}>
            <Ionicons name={icone} size={26} color={cor.verde} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: cor.tinta }}>{titulo}</Text>
          </Pressable>
        ))}
      </View>
      <View style={cartao}>
        <Text style={secao}>Alertas importantes</Text>
        {alertas.map((a) => (
          <View key={a.id} style={{ backgroundColor: '#3A2418', borderRadius: 10, padding: 12, flexDirection: 'row', gap: 8 }}>
            <Ionicons name="warning-outline" size={18} color="#FFB27A" />
            <Text style={{ color: '#FFB27A', flex: 1 }}>{a.note}</Text>
          </View>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <View style={{ flex: 1 }}><Campo rotulo="Novo alerta" value={alerta} onChangeText={setAlerta} /></View>
          <Pressable onPress={addAlerta} style={{ backgroundColor: cor.verde, borderRadius: 10, padding: 14 }}>
            <Ionicons name="add" size={22} color="#0B1517" />
          </Pressable>
        </View>
      </View>
      <View style={cartao}>
        <Text style={secao}>Endereço</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: cor.tinta }}>Atendimento domiciliar</Text>
          <Switch value={p.home_care} trackColor={{ true: cor.verde }} onValueChange={(v) => setP({ ...p, home_care: v })} />
        </View>
        <View style={[par, { alignItems: 'flex-end' }]}>
          {entrada('cep', 'CEP')}
          <Pressable onPress={buscarCep} style={{ borderWidth: 1, borderColor: cor.verde, borderRadius: 10, padding: 15 }}>
            <Text style={{ color: cor.verde, fontWeight: '700' }}>Buscar CEP</Text>
          </Pressable>
        </View>
        {entrada('street', 'Rua')}
        <View style={par}>{entrada('number', 'Número')}{entrada('complement', 'Complemento', 2)}</View>
        {entrada('district', 'Bairro')}
        <View style={par}>{entrada('city', 'Cidade', 3)}{entrada('state', 'UF')}</View>
        {entrada('access_notes', 'Acesso ao domicílio')}
        <Pressable onPress={salvar} style={{ backgroundColor: cor.verde, borderRadius: 10, padding: 16 }}>
          <Text style={{ color: '#0B1517', textAlign: 'center', fontWeight: '700' }}>Salvar ficha</Text>
        </Pressable>
      </View>
      <Pressable onPress={excluir}>
        <Text style={{ color: '#FF8A8A', textAlign: 'center', fontWeight: '700', padding: 8 }}>Excluir paciente</Text>
      </Pressable>
    </ScrollView>
  );
}
