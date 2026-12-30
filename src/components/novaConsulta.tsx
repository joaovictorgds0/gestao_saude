import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { Botao, Campo, Chip, cor, Topo } from './ui';

const horas = ['07:00', '08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
const linha = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;

export default function NovaConsulta({ onFim }: { onFim: (d?: Date) => void }) {
  const [lista, setLista] = useState<any[]>([]);
  const [p, setP] = useState<any>(null);
  const [busca, setBusca] = useState('');
  const [dia, setDia] = useState(new Date());
  const [hora, setHora] = useState('');
  const [semanas, setSemanas] = useState(1);
  const [ocupados, setOcupados] = useState<string[]>([]);
  const [aviso, setAviso] = useState('');
  const quando = (h: string, d = dia) => {
    const r = new Date(d);
    r.setHours(+h.slice(0, 2), +h.slice(3), 0, 0);
    return r;
  };

  useEffect(() => {
    supabase.from('patients').select('id, clinic_id, full_name').eq('archived', false).order('full_name')
      .then(({ data }) => setLista(data || []));
  }, []);

  useEffect(() => {
    setHora('');
    supabase.auth.getSession().then(async ({ data: s }) => {
      const { data } = await supabase.from('appointments').select('starts_at')
        .eq('professional_id', s.session!.user.id).neq('status', 'cancelado')
        .gte('starts_at', quando('00:00').toISOString()).lte('starts_at', quando('23:59').toISOString());
      setOcupados((data || []).map((c) => new Date(c.starts_at).toTimeString().slice(0, 5)));
    });
  }, [dia]);

  async function confirmar() {
    if (!hora) return setAviso('Escolha um horário.');
    const linhas = Array.from({ length: semanas }, (_, i) => {
      const d = quando(hora);
      d.setDate(d.getDate() + 7 * i);
      return { clinic_id: p.clinic_id, patient_id: p.id, starts_at: d.toISOString() };
    });
    const { error } = await supabase.from('appointments').insert(linhas);
    if (error) return setAviso(error.message);
    onFim(quando(hora));
  }

  return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
      <Topo titulo="Agendar sessão" passo={p ? 2 : 1} voltar={() => (p ? setP(null) : onFim())} />
      {!p ? (
        <>
          <Campo rotulo="Paciente" placeholder="Buscar pelo nome" value={busca} onChangeText={setBusca} />
          {lista.filter((x) => x.full_name.toLowerCase().includes(busca.toLowerCase())).slice(0, 8).map((x) => (
            <Pressable key={x.id} onPress={() => setP(x)} style={{ padding: 16, borderRadius: 10, backgroundColor: '#142628', borderWidth: 1, borderColor: cor.linha }}>
              <Text style={{ fontWeight: '600', color: cor.tinta }}>{x.full_name}</Text>
            </Pressable>
          ))}
        </>
      ) : (
        <>
          <Text style={{ fontSize: 17, fontWeight: '700', color: cor.tinta }}>{p.full_name}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {Array.from({ length: 21 }, (_, i) => {
              const d = new Date();
              d.setDate(d.getDate() + i);
              const sel = d.toDateString() === dia.toDateString();
              return (
                <Pressable key={i} onPress={() => setDia(d)} style={{ width: 52, paddingVertical: 10, alignItems: 'center', borderRadius: 10, backgroundColor: sel ? cor.verde : 'transparent' }}>
                  <Text style={{ color: sel ? '#fff' : cor.cinza }}>{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][d.getDay()]}</Text>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: sel ? '#fff' : cor.tinta }}>{d.getDate()}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={{ color: cor.tinta }}>Horários disponíveis</Text>
          <View style={linha}>
            {horas.map((h) => <Chip key={h} titulo={h} ativo={h === hora} onPress={ocupados.includes(h) ? undefined : () => setHora(h)} />)}
          </View>
          <Text style={{ color: cor.tinta }}>Repetir por semanas</Text>
          <View style={linha}>
            {[1, 4, 8, 12].map((n) => <Chip key={n} titulo={String(n)} ativo={n === semanas} onPress={() => setSemanas(n)} />)}
          </View>
          {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
          <Botao titulo="Confirmar agendamento" onPress={confirmar} />
        </>
      )}
    </ScrollView>
  );
}
