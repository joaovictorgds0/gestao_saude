import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { cor } from './ui';

const cartao = { backgroundColor: '#142628', borderRadius: 16, padding: 16, gap: 10 } as const;
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
const hora = (d: string) => new Date(d).toTimeString().slice(0, 5);
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export default function Inicio() {
  const [nome, setNome] = useState('');
  const [mes, setMes] = useState<any[]>([]);
  const [pacientes, setPacientes] = useState<any[]>([]);
  const [pendentes, setPendentes] = useState<number | null>(null);
  const [pagos, setPagos] = useState(0);
  const [aviso, setAviso] = useState('');
  const agora = new Date();
  const ini = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const amanha = new Date(ini.getTime() + 86400000);
  const m0 = new Date(agora.getFullYear(), agora.getMonth(), 1);
  const m1 = new Date(agora.getFullYear(), agora.getMonth() + 1, 1);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      const uid = s.session!.user.id;
      const [m, a, p, f]: any[] = await Promise.all([
        supabase.from('members').select('full_name, clinics(name)').eq('user_id', uid).limit(1).single(),
        supabase.from('appointments').select('id, starts_at, status, patients(full_name)')
          .gte('starts_at', m0.toISOString()).lt('starts_at', m1.toISOString()).order('starts_at'),
        supabase.from('patients').select('full_name, phone, birth_date, created_at').eq('archived', false),
        supabase.from('payments').select('paid, due_date').eq('kind', 'receita'),
      ]);
      setNome((m.data?.full_name || m.data?.clinics?.name || '').split(' ')[0]);
      if (a.error) setAviso(a.error.message); else setMes(a.data);
      if (!p.error) setPacientes(p.data);
      if (!f.error) {
        setPendentes(f.data.filter((x: any) => !x.paid).length);
        setPagos(f.data.filter((x: any) => x.paid && x.due_date >= iso(m0) && x.due_date < iso(m1)).length);
      }
    })();
  }, []);

  const hoje = mes.filter((x) => new Date(x.starts_at) >= ini && new Date(x.starts_at) < amanha);
  const feitas = hoje.filter((x) => x.status === 'realizado').length;
  const faltas = mes.filter((x) => x.status === 'falta').length;
  const novos = pacientes.filter((p) => new Date(p.created_at) >= m0).length;
  const aniversarios = pacientes.filter((p) => p.birth_date && +p.birth_date.slice(5, 7) === agora.getMonth() + 1)
    .sort((a, b) => a.birth_date.slice(8).localeCompare(b.birth_date.slice(8))).slice(0, 5);

  function parabens(p: any) {
    let fone = (p.phone || '').replace(/\D/g, '');
    if (!fone) return;
    if (fone.length <= 11) fone = '55' + fone;
    Linking.openURL(`https://wa.me/${fone}?text=${encodeURIComponent(`Feliz aniversário, ${p.full_name.split(' ')[0]}! Muita saúde e alegria!`)}`);
  }

  return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
      <Text style={{ fontSize: 28, fontWeight: '800', color: cor.tinta }}>{saudacao()}{nome ? `, ${nome}` : ''}!</Text>
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {([['calendar-outline', hoje.length, 'consultas hoje'], ['alert-circle-outline', faltas, 'faltas no mês'],
          ['wallet-outline', pendentes ?? '-', 'pagamentos pendentes']] as any[]).map(([ic, n, r]) => (
          <View key={r} style={[cartao, { flex: 1, padding: 12, gap: 4 }]}>
            <Ionicons name={ic} size={22} color={cor.verde} />
            <Text style={{ fontSize: 24, fontWeight: '800', color: cor.tinta }}>{n}</Text>
            <Text style={{ fontSize: 12, color: cor.cinza }}>{r}</Text>
          </View>
        ))}
      </View>
      <View style={cartao}>
        <Text style={{ fontSize: 17, fontWeight: '700', color: cor.tinta }}>Atividades de hoje</Text>
        <Text style={{ color: cor.cinza }}>{hoje.length} agendamentos, {feitas} realizados</Text>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: cor.linha }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: cor.verde, width: `${hoje.length ? (feitas / hoje.length) * 100 : 0}%` }} />
        </View>
        {!hoje.length && <Text style={{ color: cor.cinza }}>Agenda livre hoje.</Text>}
        {hoje.map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', gap: 10 }}>
            <Text style={{ fontWeight: '700', color: cor.verde }}>{hora(x.starts_at)}</Text>
            <Text style={{ flex: 1, color: cor.tinta }}>{x.patients?.full_name}</Text>
            <Text style={{ color: cor.cinza }}>{x.status}</Text>
          </View>
        ))}
      </View>
      {aniversarios.length > 0 && (
        <View style={[cartao, { backgroundColor: cor.verde }]}>
          <Text style={{ fontSize: 17, fontWeight: '700', color: '#0B1517' }}>Aniversariantes de {meses[agora.getMonth()]}</Text>
          {aniversarios.map((p) => (
            <View key={p.full_name + p.birth_date} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ flex: 1, color: '#0B1517' }}>{p.full_name} · dia {p.birth_date.slice(8)}</Text>
              <Pressable onPress={() => parabens(p)}><Ionicons name="logo-whatsapp" size={26} color="#0B1517" /></Pressable>
            </View>
          ))}
        </View>
      )}
      <View style={cartao}>
        <Text style={{ fontSize: 17, fontWeight: '700', color: cor.tinta }}>Resumo do mês</Text>
        <View style={{ flexDirection: 'row' }}>
          {([['Novos pacientes', novos], ['Agendamentos', mes.filter((x) => x.status !== 'cancelado').length], ['Pagamentos', pagos]] as any[]).map(([r, n]) => (
            <View key={r} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ fontSize: 26, fontWeight: '800', color: cor.tinta }}>{n}</Text>
              <Text style={{ fontSize: 12, color: cor.cinza }}>{r}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

/* rapido */
