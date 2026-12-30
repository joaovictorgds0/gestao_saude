import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { Botao, Chip, cor } from './ui';

const cartao = { backgroundColor: '#142628', borderRadius: 16, padding: 14, gap: 10 };
const dia = (d: string) => new Date(d).toLocaleDateString('pt-BR').slice(0, 5);

export default function Evolucao({ id, versao = 0 }: { id: string; versao?: number }) {
  const [lista, setLista] = useState<any[]>([]);
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    supabase.from('checkins').select('*').eq('patient_id', id).order('created_at', { ascending: false }).limit(10)
      .then(({ data, error }) => error ? setAviso(error.message) : setLista(data.reverse()));
  }, [id, versao]);

  async function pdf() {
    const linhas = lista.map((c) => `<tr><td>${dia(c.created_at)}</td><td>${c.pain}</td><td>${c.activity}</td></tr>`).join('');
    const { uri } = await Print.printToFileAsync({ html: `<meta charset="utf-8"><body style="font-family:sans-serif">
      <h1 style="color:#2F6B63">Evolução (informada pelo paciente)</h1>
      <table width="100%" border="1" cellpadding="8" style="border-collapse:collapse">
      <tr><th>Data</th><th>Dor (0-10)</th><th>Atividades do dia (0-10)</th></tr>${linhas}</table></body>` });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
  }

  const grafico = (titulo: string, campo: 'pain' | 'activity', cores: string) => (
    <View style={cartao}>
      <Text style={{ fontWeight: '700', color: cor.tinta }}>{titulo}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 130 }}>
        {lista.map((c) => (
          <View key={c.id} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
            <Text style={{ fontSize: 11, color: cor.tinta }}>{c[campo]}</Text>
            <View style={{ width: '80%', height: 4 + c[campo] * 9, backgroundColor: cores, borderRadius: 4 }} />
            <Text style={{ fontSize: 9, color: cor.cinza }}>{dia(c.created_at)}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <View style={{ gap: 12 }}>
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
      {!lista.length ? <Text style={{ color: cor.cinza }}>Nenhum check-in ainda.</Text> : (
        <>
          {grafico('Dor (quanto menor, melhor)', 'pain', '#D9662B')}
          {grafico('Atividades do dia (quanto maior, melhor)', 'activity', cor.verde)}
          <Botao titulo="PDF da evolução" onPress={() => pdf().catch((e) => setAviso(e.message))} />
        </>
      )}
    </View>
  );
}

export function Checkin() {
  const [id, setId] = useState('');
  const [dor, setDor] = useState(-1);
  const [atv, setAtv] = useState(-1);
  const [versao, setVersao] = useState(0);
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: s }) => {
      const { data } = await supabase.from('patients').select('id').eq('user_id', s.session!.user.id).limit(1).single();
      setId(data?.id || '');
    });
  }, []);
  async function salvar() {
    if (dor < 0 || atv < 0) return setAviso('Marque as duas notas.');
    const { error } = await supabase.from('checkins').insert({ patient_id: id, pain: dor, activity: atv });
    if (error) return setAviso(error.message);
    setDor(-1); setAtv(-1); setVersao(versao + 1);
    setAviso('Enviado. Se a dor for forte ou diferente do habitual, fale com seu profissional.');
  }
  const notas = (v: number, mudar: (n: number) => void) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {Array.from({ length: 11 }, (_, n) => <Chip key={n} titulo={String(n)} ativo={n === v} onPress={() => mudar(n)} />)}
    </View>
  );
  if (!id) return null;
  return (
    <View style={{ gap: 12 }}>
      <View style={cartao}>
        <Text style={{ fontWeight: '700', color: cor.tinta }}>Como está sua dor hoje?</Text>
        {notas(dor, setDor)}
        <Text style={{ fontWeight: '700', color: cor.tinta }}>Quanto conseguiu fazer suas atividades?</Text>
        {notas(atv, setAtv)}
        <Botao titulo="Enviar" onPress={salvar} />
        {!!aviso && <Text style={{ color: cor.cinza }}>{aviso}</Text>}
      </View>
      <Evolucao id={id} versao={versao} />
    </View>
  );
}
