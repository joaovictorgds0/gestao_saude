import Miniatura from './miniatura';
import { Checkin } from './evolucao';
import { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { Botao, Campo, Chip, cor } from './ui';

const cartao = { backgroundColor: '#142628', borderRadius: 12, padding: 14, gap: 8 };
const titulo = { fontSize: 20, fontWeight: '800', color: cor.tinta } as const;

export async function convidar(id: string, avisar: (t: string) => void) {
  const { data, error } = await supabase.rpc('create_invite', { p: id });
  if (error) return avisar(error.message);
  Alert.alert('Código de convite', `${data}\n\nVálido por 7 dias.`);
}

export function Convite({ onFim }: { onFim: () => void }) {
  const [code, setCode] = useState('');
  const [aviso, setAviso] = useState('');
  return (
    <View style={{ gap: 10 }}>
      <Campo rotulo="É paciente? Digite o código" autoCapitalize="characters" value={code} onChangeText={setCode} />
      <Botao titulo="Entrar como paciente" onPress={async () => {
        const { error } = await supabase.rpc('accept_invite', { code });
        if (error) setAviso(error.message);
        else onFim();
      }} />
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
    </View>
  );
}

function Exercicio({ x }: { x: any }) {
  const [nivel, setNivel] = useState('');
  const [texto, setTexto] = useState('');
  const [aviso, setAviso] = useState('');
  async function registrar() {
    if (!nivel) return setAviso('Escolha a dificuldade.');
    const { error } = await supabase.from('exercise_logs')
      .insert({ prescription_id: x.id, difficulty: nivel, feedback: texto.trim() || null });
    setAviso(error ? error.message : 'Registrado. Muito bem!');
    if (!error) { setNivel(''); setTexto(''); }
  }
  return (
    <View style={cartao}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><View style={{ width: 72, height: 56, borderRadius: 10, overflow: 'hidden', backgroundColor: '#1F3D3E' }}><Miniatura url={x.video_url} /></View><Text style={[titulo, { flex: 1 }]}>{x.name}</Text></View>
      <Text style={{ color: cor.cinza }}>{[x.sets && `${x.sets} séries`, x.reps && `${x.reps} rep.`, x.duration, x.frequency].filter(Boolean).join(' · ')}</Text>
      {!!x.instructions && <Text style={{ color: cor.tinta }}>{x.instructions}</Text>}
      {x.video_url?.startsWith('https://') && <Botao titulo="Ver vídeo" onPress={() => Linking.openURL(x.video_url)} />}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {['Fácil', 'Médio', 'Difícil'].map((n) => <Chip key={n} titulo={n} ativo={n === nivel} onPress={() => setNivel(n)} />)}
      </View>
      <Campo rotulo="Como foi?" value={texto} onChangeText={setTexto} />
      <Botao titulo="Registrar que fiz" onPress={registrar} />
      {!!aviso && <Text style={{ color: cor.cinza }}>{aviso}</Text>}
    </View>
  );
}

export default function AreaPaciente() {
  const [consultas, setConsultas] = useState<any[]>([]);
  const [treino, setTreino] = useState<any[]>([]);
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    supabase.from('appointments').select('id, starts_at, status')
      .gte('starts_at', new Date().toISOString()).neq('status', 'cancelado').order('starts_at').limit(5)
      .then(({ data, error }) => error ? setAviso(error.message) : setConsultas(data));
    supabase.from('prescriptions').select('*').eq('active', true).order('created_at')
      .then(({ data, error }) => error ? setAviso(error.message) : setTreino(data));
    supabase.rpc('mark_program_viewed').then(() => {});
  }, []);
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
      <Checkin />
      <Text style={titulo}>Próximas consultas</Text>
      {consultas.map((c) => (
        <View key={c.id} style={cartao}>
          <Text style={{ color: cor.tinta }}>{new Date(c.starts_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {c.status}</Text>
        </View>
      ))}
      {!consultas.length && <Text style={{ color: cor.cinza }}>Nenhuma consulta marcada.</Text>}
      <Text style={titulo}>Meu treino</Text>
      {treino.map((x) => <Exercicio key={x.id} x={x} />)}
      {!treino.length && <Text style={{ color: cor.cinza }}>Nenhum exercício ainda.</Text>}
    </ScrollView>
  );
}
