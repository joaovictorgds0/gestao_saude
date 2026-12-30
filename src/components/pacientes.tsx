import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';
import Ficha from './ficha';
import NovoPaciente from './novoPaciente';
import { cor } from './ui';

const rotulos: any = { em_tratamento: 'Em tratamento', em_treinamento: 'Em treinamento', consulta_avulsa: 'Consulta avulsa', inativo: 'Inativo' };
const tons: any = { em_tratamento: ['#1B3B44', '#8ED6E8'], em_treinamento: ['#173A2A', '#7BE0A6'], consulta_avulsa: ['#222E57', '#9FB4FF'], inativo: ['#2B3A3A', '#9DB8B4'] };

let cacheLista: any[] | null = null;
let cacheClinica = '';

export default function Pacientes() {
  const [clinica, setClinica] = useState(cacheClinica);
  const [lista, setLista] = useState<any[]>(cacheLista || []);
  const [aba, setAba] = useState('ativos');
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState('');
  const [novo, setNovo] = useState(false);
  const [aviso, setAviso] = useState('');

  async function carregar(id: string) {
    const { data, error } = await supabase.from('patients').select('id, full_name, phone, status')
      .eq('clinic_id', id).eq('archived', false).order('full_name');
    if (error) setAviso(error.message); else { cacheLista = data; setLista(data); }
  }
  useEffect(() => {
    if (cacheClinica) { carregar(cacheClinica); return; }
    supabase.from('members').select('clinic_id').limit(1).single().then(({ data, error }) => {
      if (error) return setAviso(error.message);
      cacheClinica = data.clinic_id;
      setClinica(data.clinic_id);
      carregar(data.clinic_id);
    });
  }, []);

  async function mudar(id: string, status: string) {
    const { error } = await supabase.from('patients').update({ status }).eq('id', id);
    if (error) setAviso(error.message); else carregar(clinica);
  }

  function opcoes(p: any) {
    Alert.alert(p.full_name, 'Alterar situação do paciente', [
      ...Object.keys(rotulos).filter((k) => k !== p.status).map((k) => ({ text: rotulos[k], onPress: () => mudar(p.id, k) })),
      { text: 'Voltar', style: 'cancel' as const },
    ]);
  }

  if (aberto) return <Ficha id={aberto} onVoltar={() => { setAberto(''); carregar(clinica); }} />;
  if (novo) return <NovoPaciente clinica={clinica} onFim={() => { setNovo(false); carregar(clinica); }} />;

  const ativos = lista.filter((p) => p.status !== 'inativo');
  const inativos = lista.filter((p) => p.status === 'inativo');
  const visiveis = (aba === 'ativos' ? ativos : inativos).filter((p) => p.full_name.toLowerCase().includes(busca.toLowerCase()));

  return (
    <View style={{ flex: 1, gap: 12 }}>
      <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: cor.linha }}>
        {[['ativos', `Ativos (${ativos.length})`], ['inativos', `Inativos (${inativos.length})`]].map(([k, r]) => (
          <Pressable key={k} onPress={() => setAba(k)} style={{ flex: 1, padding: 12, borderBottomWidth: 3, borderColor: aba === k ? cor.verde : 'transparent' }}>
            <Text style={{ textAlign: 'center', fontWeight: '600', color: aba === k ? cor.tinta : cor.cinza }}>{r}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#142628', borderRadius: 12, borderWidth: 1, borderColor: cor.linha, paddingHorizontal: 12 }}>
        <Ionicons name="search-outline" size={20} color={cor.cinza} />
        <TextInput placeholder="Pesquisar" placeholderTextColor="#9DB8B4" value={busca} onChangeText={setBusca} style={{ flex: 1, padding: 13, fontSize: 16, color: cor.tinta }} />
      </View>
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
      <ScrollView contentContainerStyle={{ paddingBottom: 90 }}>
        {!visiveis.length && <Text style={{ color: cor.cinza, textAlign: 'center', padding: 20 }}>Nenhum paciente aqui.</Text>}
        {visiveis.map((p) => (
          <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderColor: cor.linha }}>
            <Pressable onPress={() => setAberto(p.id)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: '#1F3D3E', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 20, color: '#6FD6C8' }}>{p.full_name[0].toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: cor.tinta }}>{p.full_name}</Text>
                <View style={{ alignSelf: 'flex-start', backgroundColor: tons[p.status][0], borderRadius: 14, paddingVertical: 4, paddingHorizontal: 12 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: tons[p.status][1] }}>{rotulos[p.status]}</Text>
                </View>
              </View>
            </Pressable>
            <Pressable onPress={() => opcoes(p)} hitSlop={12}><Ionicons name="ellipsis-vertical" size={20} color={cor.cinza} /></Pressable>
          </View>
        ))}
      </ScrollView>
      <Pressable onPress={() => setNovo(true)} accessibilityLabel="Novo paciente"
        style={{ position: 'absolute', right: 4, bottom: 8, width: 60, height: 60, borderRadius: 18, backgroundColor: cor.verde, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="add" size={32} color="#0B1517" />
      </Pressable>
    </View>
  );
}

/* rapido */
