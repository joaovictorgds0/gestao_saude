import { useEffect, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { Botao, cor } from './ui';

export default function Alertas() {
  const [lista, setLista] = useState<any[] | null>(null);
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    supabase.from('patients')
      .select('id, full_name, phone, prescriptions(created_at, active, exercise_logs(created_at)), appointments(status, starts_at), checkins(pain, created_at)')
      .eq('archived', false).then(({ data, error }) => {
        if (error) return setAviso(error.message);
        const dias = (d: string) => (Date.now() - new Date(d).getTime()) / 86400000;
        setLista((data as any[]).map((p) => {
          const motivos: string[] = [];
          const treino = p.prescriptions.filter((x: any) => x.active);
          if (treino.some((x: any) => dias(x.created_at) > 7) &&
              !treino.some((x: any) => x.exercise_logs.some((l: any) => dias(l.created_at) <= 7)))
            motivos.push('Sem registrar treino há 7 dias');
          const faltas = p.appointments.filter((a: any) => a.status === 'falta' && dias(a.starts_at) <= 30).length;
          if (faltas) motivos.push(`${faltas} falta(s) nos últimos 30 dias`);
          const c = p.checkins.sort((a: any, b: any) => b.created_at.localeCompare(a.created_at));
          if (c.length > 1 && c[0].pain - c[1].pain >= 2) motivos.push(`Dor subiu de ${c[1].pain} para ${c[0].pain}`);
          return { ...p, motivos };
        }).filter((p) => p.motivos.length));
      });
  }, []);

  function chamar(p: any) {
    let fone = (p.phone || '').replace(/\D/g, '');
    if (!fone) return setAviso('Paciente sem telefone.');
    if (fone.length <= 11) fone = '55' + fone;
    const msg = `Olá, ${p.full_name.split(' ')[0]}! Como você está? Senti sua falta no acompanhamento.`;
    Linking.openURL(`https://wa.me/${fone}?text=${encodeURIComponent(msg)}`);
  }

  return (
    <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
      <Text style={{ fontSize: 24, fontWeight: '800', color: cor.tinta }}>Precisam de atenção</Text>
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
      {lista?.length === 0 && <Text style={{ color: cor.cinza }}>Nenhum alerta no momento.</Text>}
      {lista?.map((p) => (
        <View key={p.id} style={{ backgroundColor: '#142628', borderRadius: 16, padding: 14, gap: 8, borderLeftWidth: 5, borderLeftColor: '#D9662B' }}>
          <Text style={{ fontWeight: '700', color: cor.tinta }}>{p.full_name}</Text>
          {p.motivos.map((m: string) => <Text key={m} style={{ color: '#FFB27A' }}>{m}</Text>)}
          <Botao titulo="Chamar no WhatsApp" onPress={() => chamar(p)} />
        </View>
      ))}
    </ScrollView>
  );
}
