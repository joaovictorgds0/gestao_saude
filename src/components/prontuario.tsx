import { gerarPdf } from '../lib/pdf';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { Botao, Campo, Chip, cor } from './ui';

const tipos = ['Evolução', 'Anamnese', 'Avaliação inicial', 'Diagnóstico funcional', 'Objetivos', 'Plano de tratamento'];

export default function Prontuario({ id, onVoltar }: { id: string; onVoltar: () => void }) {
  const [lista, setLista] = useState<any[]>([]);
  const [tipo, setTipo] = useState('Evolução');
  const [texto, setTexto] = useState('');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    const { data, error } = await supabase.from('records').select('*')
      .eq('patient_id', id).order('created_at', { ascending: false });
    if (error) setAviso(error.message);
    else setLista(data);
  }
  useEffect(() => { carregar(); }, [id]);

  async function salvar() {
    if (salvando || !texto.trim()) return;
    setSalvando(true);
    const { error } = await supabase.from('records').insert({ patient_id: id, kind: tipo, content: texto.trim() });
    setSalvando(false);
    if (error) return setAviso(error.message);
    setTexto('');
    setAviso('Registro salvo.');
    carregar();
  }

  return (
    <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
      <Text style={{ fontSize: 24, fontWeight: '800', color: cor.tinta }}>Prontuário</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {tipos.map((t) => <Chip key={t} titulo={t} ativo={t === tipo} onPress={() => setTipo(t)} />)}
      </View>
      <Campo rotulo={tipo} multiline value={texto} onChangeText={setTexto} placeholder="Escreva o registro" />
      {!!aviso && <Text style={{ color: cor.cinza }}>{aviso}</Text>}
      <Botao titulo={salvando ? 'Salvando...' : 'Salvar registro'} onPress={salvar} />
      {lista.map((r) => (
        <View key={r.id} style={{ backgroundColor: '#142628', borderRadius: 12, padding: 14, gap: 4, borderLeftWidth: 4, borderLeftColor: cor.verde }}>
          <Text style={{ fontWeight: '700', color: cor.tinta }}>{r.kind}</Text>
          <Text style={{ color: cor.cinza, fontSize: 12 }}>{new Date(r.created_at).toLocaleString('pt-BR')}</Text>
          <Text style={{ color: cor.tinta }}>{r.content}</Text>
        </View>
      ))}
      <Botao titulo="Gerar PDF" onPress={() => gerarPdf(id).catch((e) => setAviso(e.message))} />
      <Botao titulo="Voltar para a ficha" onPress={onVoltar} />
    </ScrollView>
  );
}
