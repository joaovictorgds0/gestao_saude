import { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { supabase } from '../lib/supabase';
import { Botao, Campo, Topo } from './ui';

const mascara = (v: string, m: string) => {
  const n = v.replace(/\D/g, '');
  let i = 0, r = '';
  for (const c of m) {
    if (i >= n.length) break;
    r += c === '9' ? n[i++] : c;
  }
  return r;
};

export default function NovoPaciente({ clinica, onFim }: { clinica: string; onFim: () => void }) {
  const [passo, setPasso] = useState(1);
  const [f, setF] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState('');
  const campo = (c: string, rotulo: string, m?: string) => (
    <Campo rotulo={rotulo} value={f[c] || ''} keyboardType={m ? 'number-pad' : 'default'}
      onChangeText={(v) => setF({ ...f, [c]: m ? mascara(v, m) : v })} />
  );

  async function avancar() {
    if (!f.full_name?.trim()) return setAviso('Digite o nome do paciente.');
    const nasc = f.birth_date?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (f.birth_date && !nasc) return setAviso('Complete a data de nascimento.');
    setAviso('');
    if (passo === 1) return setPasso(2);
    const { error } = await supabase.from('patients').insert({
      clinic_id: clinica, full_name: f.full_name.trim(),
      cpf: f.cpf?.replace(/\D/g, '') || null,
      birth_date: nasc ? `${nasc[3]}-${nasc[2]}-${nasc[1]}` : null,
      phone: f.phone || null, email: f.email?.trim() || null,
      emergency_contact: f.emergency_contact || null, legal_guardian: f.legal_guardian || null,
    });
    if (error) return setAviso(error.message);
    onFim();
  }

  return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
      <Topo titulo="Cadastrar paciente" passo={passo} voltar={() => (passo === 2 ? setPasso(1) : onFim())} />
      {passo === 1 ? (
        <>
          {campo('full_name', 'Nome completo')}
          {campo('cpf', 'CPF', '999.999.999-99')}
          {campo('birth_date', 'Data de nascimento', '99/99/9999')}
          {campo('phone', 'Telefone', '(99) 99999-9999')}
        </>
      ) : (
        <>
          {campo('email', 'E-mail')}
          {campo('emergency_contact', 'Contato de emergência')}
          {campo('legal_guardian', 'Responsável legal')}
        </>
      )}
      {!!aviso && <Text style={{ color: '#FFB27A' }}>{aviso}</Text>}
      <Botao titulo={passo === 1 ? 'Continuar' : 'Salvar paciente'} onPress={avancar} />
    </ScrollView>
  );
}
