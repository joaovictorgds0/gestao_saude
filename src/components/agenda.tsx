import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';
import NovaConsulta from './novaConsulta';

const C = { fundo: '#0B1517', painel: '#142628', borda: '#22403F', verde: '#6FD6C8', texto: '#F2F7F6', suave: '#9DB8B4', botao: '#1F3D3E' };
const cores: any = { agendado: '#9DB8B4', confirmado: '#6FD6C8', realizado: '#6FA8FF', falta: '#FF9A5C', cancelado: '#FF6B6B' };
const dois = (n: number) => String(n).padStart(2, '0');
const dataBr = (d: Date) => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`;
const hora = (d: Date) => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const dias = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const abrev = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function ler(dia: string, h: string) {
  const a = dia.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const b = h.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!a || !b) return null;
  const d = new Date(+a[3], +a[2] - 1, +a[1], +b[1], +b[2]);
  return d.getDate() === +a[1] && d.getMonth() === +a[2] - 1 ? d : null;
}
function inicioSemana(d: Date) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() - ((r.getDay() + 6) % 7));
  return r;
}
const endereco = (p: any) => (p?.street && p?.city ? [p.street, p.number, p.district, p.city, p.state].filter(Boolean).join(', ') : '');

const mascaraData = (t: string) => t.replace(/\D/g, '').slice(0, 8).replace(/(\d{2})(\d)/, '$1/$2').replace(/(\d{2}\/\d{2})(\d)/, '$1/$2');
const mascaraHora = (t: string) => t.replace(/\D/g, '').slice(0, 4).replace(/(\d{2})(\d)/, '$1:$2');

export default function Agenda() {
  const [visao, setVisao] = useState('Dia');
  const [base, setBase] = useState(new Date());
  const [lista, setLista] = useState<any[]>([]);
  const [novo, setNovo] = useState(false);
  const [aberto, setAberto] = useState('');
  const [dia, setDia] = useState('');
  const [h, setH] = useState('');
  const [aviso, setAviso] = useState('');
  const [agora, setAgora] = useState(Date.now());
  const semana = inicioSemana(base);
  const ini = visao === 'Mês' ? new Date(base.getFullYear(), base.getMonth(), 1) : semana;
  const fim = visao === 'Mês' ? new Date(base.getFullYear(), base.getMonth() + 1, 1) : new Date(semana.getFullYear(), semana.getMonth(), semana.getDate() + 7);

  async function carregar() {
    const { data, error } = await supabase.from('appointments')
      .select('id, starts_at, status, duration_min, patients(full_name, phone, street, number, district, city, state)')
      .gte('starts_at', ini.toISOString()).lt('starts_at', fim.toISOString()).order('starts_at');
    if (error) setAviso(error.message);
    else { setLista(data); setAviso(''); }
  }
  useEffect(() => { carregar(); }, [visao, base.getTime()]);
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  function mover(n: number) {
    const d = new Date(base);
    if (visao === 'Mês') d.setMonth(d.getMonth() + n);
    else d.setDate(d.getDate() + n * (visao === 'Semana' ? 7 : 1));
    setBase(d);
  }
  async function mudar(id: string, campos: object) {
    setLista((l) => l.map((x) => (x.id === id ? { ...x, ...campos } : x)));
    const { error } = await supabase.from('appointments').update(campos).eq('id', id);
    setAviso(error ? error.message : '');
    if (error || 'starts_at' in campos) carregar();
  }
  function excluir(id: string) {
    Alert.alert('Excluir agendamento?', 'Esta ação não pode ser desfeita.', [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => {
        setLista((l) => l.filter((x) => x.id !== id));
        const { error } = await supabase.from('appointments').delete().eq('id', id);
        setAviso(error ? error.message : '');
        if (error) carregar();
      } },
    ]);
  }
  function whatsapp(c: any) {
    let fone = (c.patients?.phone || '').replace(/\D/g, '');
    if (!fone) return setAviso('Paciente sem telefone.');
    if (fone.length <= 11) fone = '55' + fone;
    const d = new Date(c.starts_at);
    Linking.openURL(`https://wa.me/${fone}?text=${encodeURIComponent(`Olá! Lembrando sua consulta em ${dataBr(d)} às ${hora(d)}. Pode confirmar?`)}`);
  }
  function rota(c: any, app: 'google' | 'waze') {
    const q = encodeURIComponent(endereco(c.patients));
    Linking.openURL(app === 'waze' ? `https://waze.com/ul?q=${q}&navigate=yes` : `https://www.google.com/maps/dir/?api=1&destination=${q}`);
  }
  function alternar(c: any) {
    const d = new Date(c.starts_at);
    setAberto(aberto === c.id ? '' : c.id);
    setDia(dataBr(d));
    setH(hora(d));
  }

  if (novo) return <NovaConsulta onFim={(d) => { setNovo(false); if (d) setBase(d); }} />;

  const hoje = mesmoDia(base, new Date());
  const doDia = lista.filter((x) => mesmoDia(new Date(x.starts_at), base));
  const ativos = doDia.filter((x) => ['agendado', 'confirmado'].includes(x.status));
  const destaque = visao !== 'Dia' ? null : hoje
    ? ativos.find((x) => new Date(x.starts_at).getTime() + x.duration_min * 60000 >= agora) || null
    : ativos[0] || null;
  let rotulo = 'Primeira visita do dia';
  if (destaque && hoje) {
    const m = Math.round((new Date(destaque.starts_at).getTime() - agora) / 60000);
    rotulo = m <= 0 ? 'Em andamento' : `Próxima visita em ${m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + dois(m % 60) + 'min' : '')}`;
  }

  const botao = (titulo: string, acao: () => void, ativo = false, icone?: any) => (
    <Pressable key={titulo} onPress={acao} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, backgroundColor: ativo ? C.verde : C.botao, borderRadius: 12, padding: 13, flex: 1, minWidth: '45%' })}>
      {icone && <Ionicons name={icone} size={18} color={ativo ? C.fundo : C.texto} />}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: ativo ? C.fundo : C.texto, fontWeight: '700' }}>{titulo}</Text>
    </Pressable>
  );
  const entrada = (v: string, mudarV: (t: string) => void, ph: string) => (
    <TextInput value={v} keyboardType="number-pad" maxLength={ph.startsWith('HH') ? 5 : 10}
      onChangeText={(t) => mudarV(ph.startsWith('HH') ? mascaraHora(t) : mascaraData(t))} placeholder={ph} placeholderTextColor={C.suave}
      style={{ flex: 1, backgroundColor: C.botao, borderRadius: 12, padding: 13, color: C.texto }} />
  );

  const acoes = (c: any) => (
    <View style={{ gap: 10, paddingVertical: 12 }}>
      <View style={{ flexDirection: 'row' }}>{botao('WhatsApp', () => whatsapp(c), false, 'logo-whatsapp')}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {['confirmado', 'realizado', 'falta', 'cancelado'].map((st) => botao(st, () => mudar(c.id, { status: st }), c.status === st))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>{entrada(dia, setDia, 'DD/MM/AAAA')}{entrada(h, setH, 'HH:MM')}</View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {botao('Reagendar', () => {
          const q = ler(dia, h);
          if (!q) return setAviso('Confira a data e a hora.');
          mudar(c.id, { starts_at: q.toISOString(), status: 'agendado' });
        })}
        {botao('Excluir', () => excluir(c.id), false, 'trash-outline')}
      </View>
    </View>
  );

  const linha = (c: any) => {
    const d = new Date(c.starts_at);
    const p = c.patients;
    return (
      <View key={c.id}>
        <Pressable onPress={() => alternar(c)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderColor: C.borda }}>
          <View style={{ width: 64 }}>
            <Text numberOfLines={1} style={{ fontSize: 20, fontWeight: '800', color: C.texto }}>{hora(d)}</Text>
            <Text style={{ color: C.suave, fontSize: 12 }}>{c.duration_min} min</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: C.texto }}>{p?.full_name}</Text>
            <Text style={{ color: C.suave }}>{p?.district || p?.city || ''}{p?.district || p?.city ? ' · ' : ''}<Text style={{ color: cores[c.status] }}>{c.status}</Text></Text>
          </View>
          <Ionicons name={aberto === c.id ? 'chevron-down' : 'chevron-forward'} size={18} color={C.suave} />
        </Pressable>
        {!!endereco(p) && (
          <View style={{ paddingBottom: 12, gap: 8 }}>
            <Text style={{ color: C.suave, fontSize: 13 }} numberOfLines={2}>{endereco(p)}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {botao('Google Maps', () => rota(c, 'google'), false, 'map-outline')}
              {botao('Waze', () => rota(c, 'waze'), false, 'navigate')}
            </View>
          </View>
        )}
        {aberto === c.id && acoes(c)}
      </View>
    );
  };

  const grupos: Record<string, any[]> = {};
  lista.forEach((x) => { const k = new Date(x.starts_at).toDateString(); (grupos[k] = grupos[k] || []).push(x); });
  const grande = visao === 'Mês' ? `${meses[base.getMonth()]} ${base.getFullYear()}`
    : visao === 'Semana' ? `${semana.getDate()} a ${new Date(fim.getTime() - 86400000).getDate()} de ${meses[semana.getMonth()]}`
    : `${base.getDate()} de ${meses[base.getMonth()]}`;
  const pequeno = visao === 'Dia' ? `${hoje ? 'Hoje, ' : ''}${dias[base.getDay()]}` : visao === 'Semana' ? 'Semana' : 'Mês';

  return (
    <View style={{ flex: 1, backgroundColor: C.fundo, borderRadius: 24, overflow: 'hidden' }}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 100 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.suave, fontSize: 15 }}>{pequeno}</Text>
            <Text style={{ color: C.texto, fontSize: 30, fontWeight: '800', letterSpacing: -1 }}>{grande}</Text>
          </View>
          <Pressable onPress={() => mover(-1)} hitSlop={12} style={{ padding: 8 }}><Ionicons name="chevron-back" size={22} color={C.verde} /></Pressable>
          <Pressable onPress={() => mover(1)} hitSlop={12} style={{ padding: 8 }}><Ionicons name="chevron-forward" size={22} color={C.verde} /></Pressable>
        </View>
        <View style={{ flexDirection: 'row', backgroundColor: C.painel, borderRadius: 14, padding: 4 }}>
          {['Dia', 'Semana', 'Mês'].map((v) => (
            <Pressable key={v} onPress={() => setVisao(v)} style={{ flex: 1, padding: 10, borderRadius: 11, backgroundColor: visao === v ? C.botao : 'transparent' }}>
              <Text style={{ textAlign: 'center', fontWeight: '700', color: visao === v ? C.texto : C.suave }}>{v}</Text>
            </Pressable>
          ))}
        </View>
        {visao !== 'Mês' && (
          <View style={{ flexDirection: 'row' }}>
            {abrev.map((nome, i) => {
              const d = new Date(semana); d.setDate(d.getDate() + i);
              const sel = visao === 'Dia' && mesmoDia(d, base);
              const n = lista.filter((x) => mesmoDia(new Date(x.starts_at), d) && x.status !== 'cancelado').length;
              return (
                <Pressable key={nome} onPress={() => { setBase(d); setVisao('Dia'); }} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: sel ? C.verde : C.suave, fontWeight: '600' }}>{nome}</Text>
                  <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? C.verde : 'transparent' }}>
                    <Text style={{ fontSize: 19, fontWeight: '700', color: sel ? C.fundo : C.texto }}>{d.getDate()}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 3, height: 5 }}>
                    {Array.from({ length: Math.min(n, 3) }).map((_, k) => <View key={k} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: sel ? C.verde : C.suave }} />)}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
        {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
        {destaque && (
          <View style={{ backgroundColor: C.painel, borderRadius: 22, padding: 18, gap: 8, borderWidth: 1, borderColor: C.borda }}>
            <Text style={{ color: C.verde, fontWeight: '700' }}>{rotulo}</Text>
            <Pressable onPress={() => alternar(destaque)} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
                <Text style={{ fontSize: 56, fontWeight: '800', color: C.texto, letterSpacing: -2 }}>{hora(new Date(destaque.starts_at))}</Text>
                <Text style={{ color: C.suave, fontSize: 16, marginBottom: 12 }}>{destaque.duration_min} min</Text>
              </View>
              <Text style={{ fontSize: 22, fontWeight: '800', color: C.texto }}>{destaque.patients?.full_name}</Text>
              {!!endereco(destaque.patients) && <Text style={{ color: C.suave, fontSize: 15, lineHeight: 21 }}>{endereco(destaque.patients)}</Text>}
            </Pressable>
            {!!endereco(destaque.patients) && (
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                {botao('Google Maps', () => rota(destaque, 'google'), false, 'map-outline')}
                {botao('Waze', () => rota(destaque, 'waze'), false, 'navigate')}
              </View>
            )}
            {aberto === destaque.id && acoes(destaque)}
          </View>
        )}
        {visao === 'Dia' ? (
          <View>
            {!doDia.length && <Text style={{ color: C.suave, textAlign: 'center', padding: 24 }}>Agenda livre neste dia.</Text>}
            {doDia.filter((x) => x !== destaque).map(linha)}
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            {!lista.length && <Text style={{ color: C.suave, textAlign: 'center', padding: 24 }}>Nenhuma consulta no período.</Text>}
            {Object.keys(grupos).map((k) => {
              const d = new Date(k);
              return (
                <View key={k}>
                  <Text style={{ color: C.verde, fontWeight: '700', marginTop: 8 }}>{dias[d.getDay()]}, {d.getDate()}</Text>
                  {grupos[k].map(linha)}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
      <Pressable onPress={() => setNovo(true)} accessibilityLabel="Nova consulta"
        style={{ position: 'absolute', right: 16, bottom: 16, width: 60, height: 60, borderRadius: 30, backgroundColor: C.verde, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="add" size={32} color={C.fundo} />
      </Pressable>
    </View>
  );
}
