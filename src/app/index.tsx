import AreaPaciente, { Convite } from '../components/paciente';
import Login from '../components/login';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import Profissional from "../components/profissional";

type Area = 'carregando' | 'profissional' | 'paciente' | 'novo' | 'erro';

export default function Inicio() {
  const [session, setSession] = useState<Session | null>(null);
  const [area, setArea] = useState<Area>('carregando');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [clinica, setClinica] = useState('');
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;

  async function descobrirArea(id: string) {
    setArea('carregando');
    const equipe = await supabase.from('members').select('role').eq('user_id', id).limit(1);
    if (equipe.error) { setAviso(equipe.error.message); return setArea('erro'); }
    if (equipe.data.length) return setArea('profissional');
    const paciente = await supabase.from('patients').select('id').eq('user_id', id).limit(1);
    if (paciente.error) { setAviso(paciente.error.message); return setArea('erro'); }
    setArea(paciente.data.length ? 'paciente' : 'novo');
  }

  useEffect(() => {
    if (userId) descobrirArea(userId);
  }, [userId]);

  async function entrar(criar: boolean) {
    setAviso('');
    const dados = { email: email.trim(), password: senha };
    const { data, error } = criar
      ? await supabase.auth.signUp(dados)
      : await supabase.auth.signInWithPassword(dados);
    if (error) setAviso(error.message);
    else if (criar && !data.session) setAviso('Confirme pelo link enviado ao seu e-mail.');
  }

  async function criarClinica() {
    if (!clinica.trim()) return setAviso('Digite o nome da clínica.');
    const { error } = await supabase.rpc('create_clinic', { clinic_name: clinica.trim() });
    if (error) return setAviso(error.message);
    setAviso('');
    setArea('profissional');
  }

  const botao = (titulo: string, acao: () => void) => (
    <Pressable style={[s.botao, (titulo === 'Criar conta' || titulo === 'Sair') && s.secundario]} onPress={acao}>
      <Text style={[s.botaoTexto, (titulo === 'Criar conta' || titulo === 'Sair') && s.secundarioTexto]}>{titulo}</Text>
    </Pressable>
  );

  if (!session) return <Login />;

  return (
    <SafeAreaView style={s.tela}>
      {!session ? (
        <>
          <Text style={s.marca}>✚</Text>
          <Text style={s.titulo}>Fisio App</Text>
          <Text style={s.texto}>Acompanhe cada passo da reabilitação.</Text>
          <TextInput style={s.campo} placeholder="E-mail" placeholderTextColor="#9DB8B4"
            autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
          <TextInput style={s.campo} placeholder="Senha" placeholderTextColor="#9DB8B4"
            secureTextEntry value={senha} onChangeText={setSenha} />
          {botao('Entrar', () => entrar(false))}
          {botao('Criar conta', () => entrar(true))}
        </>
      ) : (
        <>
          {area === 'carregando' && <Text style={s.texto}>Carregando...</Text>}
          {area === 'profissional' && <Profissional />}
          {area === 'paciente' && <AreaPaciente />}
          {area === 'novo' && (
            <>
              <Text style={s.texto}>É profissional? Cadastre sua clínica (ou seu nome).</Text>
              <TextInput style={s.campo} placeholder="Nome da clínica" placeholderTextColor="#9DB8B4"
                value={clinica} onChangeText={setClinica} />
              {botao('Criar clínica', criarClinica)}
              <Convite onFim={() => descobrirArea(userId!)} />
            </>
          )}
          {area === 'erro' && userId && botao('Tentar de novo', () => descobrirArea(userId))}
          {area !== 'profissional' && botao('Sair', () => { setAviso(''); supabase.auth.signOut(); })}
        </>
      )}
      {!!aviso && <Text style={s.texto}>{aviso}</Text>}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  "texto": {
    "color": "#9DB8B4",
    "fontSize": 15,
    "textAlign": "center"
  },
  "titulo": {
    "fontSize": 32,
    "fontWeight": "800",
    "color": "#F2F7F6",
    "textAlign": "center"
  },
  "campo": {
    "backgroundColor": '#142628',
    "borderWidth": 1,
    "borderColor": "#22403F",
    "borderRadius": 12,
    "paddingVertical": 14,
    "paddingHorizontal": 16,
    "fontSize": 16,
    "color": "#F2F7F6"
  },
  "cartao": {
    "backgroundColor": '#142628',
    "borderRadius": 14,
    "padding": 16,
    "borderLeftWidth": 4,
    "borderLeftColor": "#6FD6C8",
    "gap": 4
  },
  "botao": {
    "backgroundColor": "#6FD6C8",
    "borderRadius": 12,
    "paddingVertical": 14,
    "paddingHorizontal": 14,
    "minWidth": 52
  },
  "botaoTexto": {
    "color": '#0B1517',
    "textAlign": "center",
    "fontWeight": "600",
    "fontSize": 15
  },
  "secundario": {
    "backgroundColor": "#1F3D3E"
  },
  "secundarioTexto": {
    "color": "#F2F7F6"
  },
  "lista": {
    "gap": 12,
    "paddingBottom": 24
  },
  "linha": {
    "flexDirection": "row",
    "justifyContent": "space-between",
    "alignItems": "center",
    "gap": 8
  },
  "area": {
    "flex": 1,
    "gap": 12
  },
  "tela": {
    "flex": 1,
    "justifyContent": "center",
    "padding": 20,
    "gap": 12,
    "backgroundColor": "#0B1517"
  },
  "marca": {
    "alignSelf": "center",
    "fontSize": 36,
    "color": '#0B1517',
    "backgroundColor": "#6FD6C8",
    "width": 68,
    "height": 68,
    "lineHeight": 68,
    "textAlign": "center",
    "borderRadius": 20,
    "overflow": "hidden"
  }
});
