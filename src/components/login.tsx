import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Dimensions, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

const FUNDO = '#19302F';
const { height, width } = Dimensions.get('window');
const FOTO_ALTURA = height * 0.52;
const FOTO_LARGURA = FOTO_ALTURA * (1344 / 756);
const FOTO_ESQUERDA = Math.min(0, Math.max(width - FOTO_LARGURA, width / 2 - 0.36 * FOTO_LARGURA));
const campo = { backgroundColor: '#264A4B', borderRadius: 14, padding: 17, fontSize: 16, color: '#fff' } as const;

export default function Login() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [aviso, setAviso] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function entrar(criar: boolean) {
    if (carregando) return;
    setCarregando(true);
    const d = { email: email.trim(), password: senha };
    const { data, error } = criar ? await supabase.auth.signUp(d) : await supabase.auth.signInWithPassword(d);
    setCarregando(false);
    setAviso(error ? error.message : criar && !data.session ? 'Confirme pelo link enviado ao seu e-mail.' : '');
  }

  return (
    <View style={{ flex: 1, backgroundColor: FUNDO }}>
      <StatusBar style="light" />
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: FOTO_ALTURA, overflow: 'hidden' }}>
        <Image source={require('../assets/login.jpg')} resizeMode="cover"
          style={{ position: 'absolute', top: 0, left: FOTO_ESQUERDA, width: FOTO_LARGURA, height: FOTO_ALTURA }} />
      </View>
      <LinearGradient colors={['rgba(25,48,47,0)', 'rgba(25,48,47,0.75)', FUNDO]} locations={[0, 0.6, 1]}
        style={{ position: 'absolute', top: FOTO_ALTURA - 230, left: 0, right: 0, height: 230 }} />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: height * 0.4, paddingHorizontal: 24, paddingBottom: insets.bottom + 24, gap: 14 }}>
        <Text style={{ fontSize: 56, fontWeight: '800', color: '#fff', letterSpacing: -2 }}>Movi</Text>
        <Text style={{ fontSize: 17, color: '#BFE0DA', lineHeight: 24, marginBottom: 8 }}>
          Sua agenda de atendimentos e o caminho até cada paciente.
        </Text>
        <TextInput placeholder="E-mail" placeholderTextColor="#9CC5BF" autoCapitalize="none" autoCorrect={false}
          keyboardType="email-address" textContentType="emailAddress" value={email} onChangeText={setEmail} style={campo} />
        <TextInput placeholder="Senha" placeholderTextColor="#9CC5BF" secureTextEntry textContentType="password"
          value={senha} onChangeText={setSenha} style={campo} />
        <Pressable onPress={() => entrar(false)} style={{ backgroundColor: '#fff', borderRadius: 14, padding: 17, opacity: carregando ? 0.7 : 1 }}>
          <Text style={{ color: FUNDO, textAlign: 'center', fontWeight: '700', fontSize: 17 }}>{carregando ? 'Entrando...' : 'Entrar'}</Text>
        </Pressable>
        {!!aviso && <Text style={{ color: '#FFD9A8', textAlign: 'center' }}>{aviso}</Text>}
        <Pressable onPress={() => entrar(true)} style={{ padding: 8 }}>
          <Text style={{ color: '#BFE0DA', textAlign: 'center' }}>Primeiro acesso? <Text style={{ fontWeight: '700', color: '#fff' }}>Criar conta</Text></Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
