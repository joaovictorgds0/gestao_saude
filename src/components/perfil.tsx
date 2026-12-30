import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { Botao, Campo, cor } from './ui';

const pessoais = [['full_name', 'Nome completo'], ['crefito', 'CREFITO'], ['specialty', 'Especialidade'], ['phone', 'Telefone']];
const daClinica = [['name', 'Nome da clínica'], ['document', 'CNPJ ou CPF'], ['phone', 'Telefone'], ['email', 'E-mail'], ['address', 'Endereço']];
const cartao = { backgroundColor: '#142628', borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: cor.linha };

function mascara(n: string, m: string) {
  let i = 0, r = '';
  for (const x of m) {
    if (i >= n.length) break;
    r += x === '9' ? n[i++] : x;
  }
  return r;
}

function formatar(campo: string, v: string) {
  if (campo === 'phone') {
    const d = v.replace(/\D/g, '').slice(0, 11);
    return mascara(d, d.length > 10 ? '(99) 99999-9999' : '(99) 9999-9999');
  }
  if (campo === 'document') {
    const d = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14);
    const cpf = d.length <= 11 && !/[A-Z]/.test(d);
    return mascara(d, cpf ? '999.999.999-99' : '99.999.999/9999-99');
  }
  return v;
}

const extras = (campo: string) =>
  campo === 'phone' ? { maxLength: 15, keyboardType: 'number-pad' as const }
  : campo === 'document' ? { maxLength: 18, keyboardType: 'numbers-and-punctuation' as const, autoCapitalize: 'characters' as const }
  : { maxLength: 120 };

function incompleto(campo: string, v?: string) {
  const n = (v || '').replace(/[^A-Za-z0-9]/g, '').length;
  if (!n) return false;
  if (campo === 'phone') return n !== 10 && n !== 11;
  return campo === 'document' && n !== 11 && n !== 14;
}

export default function Perfil() {
  const [eu, setEu] = useState<any>(null);
  const [clinica, setClinica] = useState<any>(null);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: s }) => {
      const m = await supabase.from('members').select('*').eq('user_id', s.session!.user.id).limit(1).single();
      if (m.error) return setAviso(m.error.message);
      setEu(m.data);
      const c = await supabase.from('clinics').select('*').eq('id', m.data.clinic_id).single();
      if (c.error) setAviso(c.error.message);
      else setClinica(c.data);
    });
  }, []);

  async function salvar() {
    if (incompleto('phone', eu.phone) || incompleto('phone', clinica.phone)) return setAviso('Telefone incompleto. Inclua o DDD.');
    if (incompleto('document', clinica.document)) return setAviso('CPF ou CNPJ incompleto.');
    const pegar = (origem: any, campos: string[][]) =>
      Object.fromEntries(campos.map(([c]) => [c, origem[c]?.trim() || null]));
    const m = await supabase.from('members').update(pegar(eu, pessoais))
      .eq('clinic_id', eu.clinic_id).eq('user_id', eu.user_id);
    if (m.error) return setAviso(m.error.message);
    if (eu.role === 'admin') {
      if (!clinica.name?.trim()) return setAviso('Digite o nome da clínica.');
      const c = await supabase.from('clinics').update(pegar(clinica, daClinica)).eq('id', clinica.id);
      if (c.error) return setAviso(c.error.message);
    }
    setAviso('Dados salvos.');
  }

  return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 30 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
      <Text style={{ fontSize: 24, fontWeight: '800', color: cor.tinta }}>Perfil</Text>
      {eu && (
        <View style={cartao}>
          <Text style={{ fontWeight: '700', color: cor.verde }}>Meus dados</Text>
          {pessoais.map(([c, r]) => <Campo key={c} rotulo={r} {...extras(c)} value={formatar(c, eu[c] || '')} onChangeText={(v) => setEu({ ...eu, [c]: formatar(c, v) })} />)}
        </View>
      )}
      {clinica && (
        <View style={cartao}>
          <Text style={{ fontWeight: '700', color: cor.verde }}>Clínica</Text>
          {daClinica.map(([c, r]) => <Campo key={c} rotulo={r} editable={eu.role === 'admin'} {...extras(c)} value={formatar(c, clinica[c] || '')} onChangeText={(v) => setClinica({ ...clinica, [c]: formatar(c, v) })} />)}
        </View>
      )}
      {!!aviso && <Text style={{ color: cor.cinza, textAlign: 'center' }}>{aviso}</Text>}
      {eu && clinica && <Botao titulo="Salvar dados" onPress={salvar} />}
      <Pressable onPress={() => supabase.auth.signOut()} style={{ borderWidth: 1, borderColor: '#FF8A8A', borderRadius: 10, padding: 15 }}>
        <Text style={{ color: '#FF8A8A', textAlign: 'center', fontWeight: '700' }}>Sair da conta</Text>
      </Pressable>
    </ScrollView>
  );
}
