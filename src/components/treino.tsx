import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { enviarVideo } from '../lib/video';
import Miniatura from './miniatura';
import { Botao, Campo, Chip, cor } from './ui';

const nivelCor: any = { Fácil: '#7BE0A6', Médio: '#FFC97A', Difícil: '#FF8A8A' };
const duracoes = ['30 s', '1 min', '2 min', '5 min', '10 min'];
const frequencias = ['1x ao dia', '2x ao dia', '3x por semana', 'Dias alternados'];
const novoForm = () => ({ name: '', video_url: '', instructions: '', sets: '3', reps: '10', duration: '', frequency: '1x ao dia', escolhido: false });
const linha = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;

function Passo({ rotulo, valor, mudar }: { rotulo: string; valor: string; mudar: (v: string) => void }) {
  const n = parseInt(valor, 10) || 0;
  const botao = (icone: any, d: number) => (
    <Pressable onPress={() => mudar(String(Math.max(0, Math.min(99, n + d))))}
      style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: cor.botao, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name={icone} size={24} color={cor.verde} />
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: cor.painel, borderRadius: 18, padding: 14, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: cor.linha }}>
      <Text style={{ color: cor.cinza, fontWeight: '600' }}>{rotulo}</Text>
      <Text style={{ fontSize: 34, fontWeight: '800', color: cor.tinta }}>{n || '–'}</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>{botao('remove', -1)}{botao('add', 1)}</View>
    </View>
  );
}

export default function Treino({ id, onVoltar }: { id: string; onVoltar: () => void }) {
  const [clinica, setClinica] = useState('');
  const [nome, setNome] = useState('');
  const [biblioteca, setBiblioteca] = useState<any[]>([]);
  const [lista, setLista] = useState<any[]>([]);
  const [novo, setNovo] = useState(false);
  const [f, setF] = useState<any>(novoForm());
  const [aviso, setAviso] = useState('');

  async function carregar() {
    const p = await supabase.from('patients').select('clinic_id, full_name').eq('id', id).single();
    if (p.error) return setAviso(p.error.message);
    setClinica(p.data.clinic_id);
    setNome(p.data.full_name.split(' ')[0]);
    const b = await supabase.from('exercises').select('*').eq('clinic_id', p.data.clinic_id).order('name');
    setBiblioteca(b.data || []);
    const t = await supabase.from('prescriptions').select('*, exercise_logs(*)').eq('patient_id', id).eq('active', true).order('created_at');
    if (t.error) setAviso(t.error.message); else setLista(t.data);
  }
  useEffect(() => { carregar(); }, [id]);

  async function adicionar() {
    if (!clinica || !f.name.trim()) return setAviso('Digite ou escolha o nome do exercício.');
    const item = { name: f.name.trim(), video_url: f.video_url?.trim() || null, instructions: f.instructions?.trim() || null };
    const b = await supabase.from('exercises').upsert({ clinic_id: clinica, ...item });
    if (b.error) return setAviso(b.error.message);
    const { error } = await supabase.from('prescriptions').insert({ ...item, patient_id: id, sets: f.sets || null, reps: f.reps || null, duration: f.duration?.trim() || null, frequency: f.frequency || null });
    if (error) return setAviso(error.message);
    setF(novoForm()); setNovo(false); setAviso('');
    carregar();
  }

  function remover(x: any) {
    Alert.alert('Remover exercício?', x.name, [{ text: 'Voltar', style: 'cancel' }, { text: 'Remover', style: 'destructive', onPress: async () => {
      setLista((l) => l.filter((i) => i.id !== x.id));
      const { error } = await supabase.from('prescriptions').update({ active: false }).eq('id', x.id);
      if (error) { setAviso(error.message); carregar(); }
    } }]);
  }

  async function video() {
    try {
      setAviso('Enviando vídeo...');
      const v = await enviarVideo(clinica);
      if (v) setF((a: any) => ({ ...a, video_url: v }));
      setAviso(v ? 'Vídeo anexado.' : '');
    } catch (e: any) { setAviso(e.message); }
  }

  const voltar = (titulo: string, acao: () => void) => (
    <Pressable onPress={acao} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Ionicons name="chevron-back" size={22} color={cor.verde} />
      <Text style={{ color: cor.verde, fontWeight: '600' }}>{titulo}</Text>
    </Pressable>
  );
  const sugestoes = f.escolhido ? [] : biblioteca.filter((e) => e.name.toLowerCase().includes(f.name.toLowerCase())).slice(0, 5);

  if (novo) return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 30 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
      {voltar('Treino', () => { setNovo(false); setAviso(''); })}
      <Text style={{ fontSize: 28, fontWeight: '800', color: cor.tinta, letterSpacing: -1 }}>Novo exercício</Text>
      <Campo rotulo="1. Qual exercício?" placeholder="Digite o nome ou escolha abaixo" value={f.name}
        onChangeText={(v) => setF({ ...f, name: v, escolhido: false })} />
      {sugestoes.map((e) => (
        <Pressable key={e.name} onPress={() => setF({ ...f, name: e.name, video_url: e.video_url || '', instructions: e.instructions || '', escolhido: true })}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: cor.painel, borderRadius: 16, padding: 10, borderWidth: 1, borderColor: cor.linha }}>
          <View style={{ width: 64, height: 48, borderRadius: 10, overflow: 'hidden', backgroundColor: cor.botao }}><Miniatura url={e.video_url} tamanho={22} /></View>
          <Text style={{ flex: 1, color: cor.tinta, fontWeight: '600' }}>{e.name}</Text>
          <Ionicons name="add-circle-outline" size={22} color={cor.verde} />
        </Pressable>
      ))}
      <Text style={{ color: cor.cinza, fontWeight: '600' }}>2. Vídeo (opcional)</Text>
      {!!f.video_url && (
        <View style={{ height: 150, borderRadius: 16, overflow: 'hidden', backgroundColor: cor.botao }}><Miniatura url={f.video_url} tamanho={44} /></View>
      )}
      <Botao titulo={f.video_url ? 'Trocar vídeo do celular' : 'Enviar vídeo do celular'} onPress={video} />
      <Campo rotulo="ou cole um link (YouTube)" autoCapitalize="none" keyboardType="url" value={f.video_url?.startsWith('arquivo:') ? '' : f.video_url}
        onChangeText={(v) => setF({ ...f, video_url: v })} />
      <Text style={{ color: cor.cinza, fontWeight: '600' }}>3. Como fazer</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Passo rotulo="Séries" valor={f.sets} mudar={(v) => setF({ ...f, sets: v })} />
        <Passo rotulo="Repetições" valor={f.reps} mudar={(v) => setF({ ...f, reps: v })} />
      </View>
      <Text style={{ color: cor.cinza }}>Duração (para exercícios por tempo)</Text>
      <View style={linha}>
        {duracoes.map((d) => <Chip key={d} titulo={d} ativo={f.duration === d} onPress={() => setF({ ...f, duration: f.duration === d ? '' : d })} />)}
      </View>
      <Text style={{ color: cor.cinza }}>Frequência</Text>
      <View style={linha}>
        {frequencias.map((d) => <Chip key={d} titulo={d} ativo={f.frequency === d} onPress={() => setF({ ...f, frequency: d })} />)}
      </View>
      <Campo rotulo="Orientações ao paciente (opcional)" multiline value={f.instructions} onChangeText={(v) => setF({ ...f, instructions: v })} />
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
      <Botao titulo="Adicionar ao treino" onPress={adicionar} />
    </ScrollView>
  );

  return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 30 }}>
      {voltar('Voltar', onVoltar)}
      <View>
        <Text style={{ fontSize: 28, fontWeight: '800', color: cor.tinta, letterSpacing: -1 }}>Treino de {nome}</Text>
        <Text style={{ color: cor.cinza }}>{lista.length ? `${lista.length} exercício(s) no programa` : 'Nenhum exercício ainda'}</Text>
      </View>
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
      {!lista.length && (
        <View style={{ alignItems: 'center', gap: 8, padding: 28, backgroundColor: cor.painel, borderRadius: 20, borderWidth: 1, borderColor: cor.linha }}>
          <Ionicons name="barbell-outline" size={40} color={cor.verde} />
          <Text style={{ color: cor.tinta, fontWeight: '700', fontSize: 17 }}>Monte o primeiro treino</Text>
          <Text style={{ color: cor.cinza, textAlign: 'center' }}>Toque em "Adicionar exercício" para escolher da biblioteca ou criar um novo.</Text>
        </View>
      )}
      {lista.map((x, i) => {
        const log = [...x.exercise_logs].sort((a: any, b: any) => b.created_at.localeCompare(a.created_at))[0];
        const dados = [x.sets && `${x.sets} séries`, x.reps && `${x.reps} rep.`, x.duration, x.frequency].filter(Boolean);
        return (
          <View key={x.id} style={{ backgroundColor: cor.painel, borderRadius: 20, padding: 14, gap: 12, borderWidth: 1, borderColor: cor.linha }}>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ width: 96, height: 96, borderRadius: 16, overflow: 'hidden', backgroundColor: cor.botao }}><Miniatura url={x.video_url} tamanho={36} /></View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={{ color: cor.verde, fontWeight: '700', fontSize: 12 }}>EXERCÍCIO {i + 1}</Text>
                <Text style={{ fontSize: 17, fontWeight: '700', color: cor.tinta }}>{x.name}</Text>
                <View style={linha}>
                  {dados.map((d: any) => (
                    <View key={d} style={{ backgroundColor: cor.botao, borderRadius: 12, paddingVertical: 4, paddingHorizontal: 10 }}>
                      <Text style={{ color: cor.tinta, fontSize: 13 }}>{d}</Text>
                    </View>
                  ))}
                </View>
              </View>
              <Pressable onPress={() => remover(x)} hitSlop={12}><Ionicons name="trash-outline" size={20} color="#FF8A8A" /></Pressable>
            </View>
            {log && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderColor: cor.linha, paddingTop: 10 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: nivelCor[log.difficulty] || cor.cinza }} />
                <Text style={{ flex: 1, color: cor.cinza }}>
                  {new Date(log.created_at).toLocaleDateString('pt-BR').slice(0, 5)}: {log.difficulty}{log.feedback ? ` · ${log.feedback}` : ''}
                </Text>
              </View>
            )}
          </View>
        );
      })}
      <Botao titulo="+ Adicionar exercício" onPress={() => { setF(novoForm()); setAviso(''); setNovo(true); }} />
    </ScrollView>
  );
}
