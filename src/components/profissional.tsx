import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import Agenda from './agenda';
import Alertas from './alertas';
import Exercicios from './exercicios';
import Financeiro from './financeiro';
import Inicio from './inicio';
import Pacientes from './pacientes';
import Perfil from './perfil';
import { cor } from './ui';

type Item = { chave: string; nome: string; icone: any; Tela: any };
const todos: Item[] = [
  { chave: 'inicio', nome: 'Início', icone: 'home', Tela: Inicio },
  { chave: 'agenda', nome: 'Agenda', icone: 'calendar', Tela: Agenda },
  { chave: 'financas', nome: 'Finanças', icone: 'wallet', Tela: Financeiro },
  { chave: 'pacientes', nome: 'Pacientes', icone: 'people', Tela: Pacientes },
  { chave: 'exercicios', nome: 'Exercícios', icone: 'barbell', Tela: Exercicios },
  { chave: 'alertas', nome: 'Alertas', icone: 'notifications', Tela: Alertas },
  { chave: 'perfil', nome: 'Perfil', icone: 'person-circle', Tela: Perfil },
];
const padrao = ['inicio', 'agenda', 'financas', 'pacientes', 'exercicios'];
const MAX = 5;
const CHAVE = 'barra-inferior';
const linha = { backgroundColor: cor.painel, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: cor.linha } as const;

function Personalizar({ fixados, salvar }: { fixados: string[]; salvar: (l: string[]) => void }) {
  function alternar(k: string) {
    if (fixados.includes(k)) {
      if (fixados.length > 1) salvar(fixados.filter((x) => x !== k));
    } else if (fixados.length < MAX) {
      salvar(todos.map((t) => t.chave).filter((x) => x === k || fixados.includes(x)));
    }
  }
  return (
    <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 24 }}>
      <Text style={{ fontSize: 26, fontWeight: '800', color: cor.tinta }}>Personalizar barra</Text>
      <Text style={{ color: cor.cinza }}>Escolha até {MAX} atalhos para a barra de baixo. O Menu fica sempre disponível, e o que ficar de fora aparece dentro dele.</Text>
      <Text style={{ color: cor.verde, fontWeight: '700' }}>{fixados.length} de {MAX} escolhidos</Text>
      {todos.map((t) => {
        const ligado = fixados.includes(t.chave);
        const travado = ligado ? fixados.length === 1 : fixados.length >= MAX;
        return (
          <View key={t.chave} style={[linha, { opacity: travado ? 0.5 : 1 }]}>
            <Ionicons name={`${t.icone}-outline`} size={24} color={cor.verde} />
            <Text style={{ flex: 1, fontSize: 16, color: cor.tinta }}>{t.nome}</Text>
            <Switch value={ligado} disabled={travado} onValueChange={() => alternar(t.chave)} trackColor={{ true: cor.verde, false: cor.linha }} />
          </View>
        );
      })}
    </ScrollView>
  );
}

function Menu({ fixados, salvar }: { fixados: string[]; salvar: (l: string[]) => void }) {
  const [sub, setSub] = useState('');
  if (sub) {
    const item = todos.find((t) => t.chave === sub);
    return (
      <View style={{ flex: 1, gap: 8 }}>
        <Pressable onPress={() => setSub('')} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="chevron-back" size={22} color={cor.verde} />
          <Text style={{ color: cor.verde, fontWeight: '600' }}>Menu</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          {item ? <item.Tela /> : <Personalizar fixados={fixados} salvar={salvar} />}
        </View>
      </View>
    );
  }
  const fora = todos.filter((t) => !fixados.includes(t.chave));
  return (
    <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 24 }}>
      <Text style={{ fontSize: 30, fontWeight: '800', color: cor.tinta, letterSpacing: -1 }}>Menu</Text>
      {fora.map((t) => (
        <Pressable key={t.chave} onPress={() => setSub(t.chave)} style={linha}>
          <Ionicons name={`${t.icone}-outline`} size={24} color={cor.verde} />
          <Text style={{ flex: 1, fontSize: 16, color: cor.tinta }}>{t.nome}</Text>
          <Ionicons name="chevron-forward" size={20} color={cor.cinza} />
        </Pressable>
      ))}
      <Pressable onPress={() => setSub('personalizar')} style={linha}>
        <Ionicons name="options-outline" size={24} color={cor.verde} />
        <Text style={{ flex: 1, fontSize: 16, color: cor.tinta }}>Personalizar barra</Text>
        <Ionicons name="chevron-forward" size={20} color={cor.cinza} />
      </Pressable>
      <Pressable onPress={() => supabase.auth.signOut()} style={linha}>
        <Ionicons name="log-out-outline" size={24} color="#FF8A8A" />
        <Text style={{ fontSize: 16, color: '#FF8A8A' }}>Sair da conta</Text>
      </Pressable>
    </ScrollView>
  );
}

export default function Profissional() {
  const [fixados, setFixados] = useState<string[]>(padrao);
  const [aba, setAba] = useState('inicio');
  const [visitas, setVisitas] = useState<Record<string, number>>({});
  const vistas = useRef(new Set<string>());
  vistas.current.add(aba);
  function ir(k: string) {
    setVisitas((v) => ({ ...v, [k]: (v[k] || 0) + 1 }));
    setAba(k);
  }

  useEffect(() => {
    AsyncStorage.getItem(CHAVE).then((v) => {
      if (!v) return;
      const lista = (JSON.parse(v) as string[]).filter((k) => todos.some((t) => t.chave === k)).slice(0, MAX);
      if (lista.length) { setFixados(lista); setAba(lista[0]); }
    }).catch(() => {});
  }, []);

  function salvar(lista: string[]) {
    setFixados(lista);
    AsyncStorage.setItem(CHAVE, JSON.stringify(lista)).catch(() => {});
  }

  const barra = [...fixados.map((k) => todos.find((t) => t.chave === k)!), { chave: 'menu', nome: 'Menu', icone: 'menu', Tela: null }];
  const atual = todos.find((t) => t.chave === aba);

  return (
    <View style={{ flex: 1, gap: 12 }}>
      <StatusBar style="light" />
      <View style={{ flex: 1 }}>
        {todos.filter((x) => vistas.current.has(x.chave)).map((x) => {
          const derivada = x.chave === 'inicio' || x.chave === 'alertas';
          return (
            <View key={x.chave + (derivada ? visitas[x.chave] || 0 : '')} style={{ flex: 1, display: x.chave === aba ? 'flex' : 'none' }}>
              <x.Tela />
            </View>
          );
        })}
        {!atual && <Menu fixados={fixados} salvar={salvar} />}
      </View>
      <View style={{ flexDirection: 'row', backgroundColor: cor.painel, borderRadius: 30, padding: 6, borderWidth: 1, borderColor: cor.linha }}>
        {barra.map((t) => {
          const ativo = t.chave === aba || (t.chave === 'menu' && !atual);
          return (
            <Pressable key={t.chave} onPress={() => ir(t.chave)} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 6, borderRadius: 24, backgroundColor: ativo ? cor.botao : 'transparent' }}>
              <Ionicons name={ativo ? t.icone : `${t.icone}-outline`} size={22} color={ativo ? cor.verde : cor.cinza} />
              <Text numberOfLines={1} style={{ fontSize: 10, fontWeight: '700', color: ativo ? cor.verde : cor.cinza }}>{t.nome}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
