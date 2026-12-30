import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, TextInput, TextInputProps, View } from 'react-native';

export const cor = {
  fundo: '#0B1517', painel: '#142628', botao: '#1F3D3E', verde: '#6FD6C8',
  tinta: '#F2F7F6', cinza: '#9DB8B4', linha: '#22403F',
};

export function Campo({ rotulo, direita, ...p }: TextInputProps & { rotulo: string; direita?: any }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: cor.cinza, fontWeight: '600' }}>{rotulo}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: cor.linha, borderRadius: 14, backgroundColor: cor.painel, paddingRight: 12 }}>
        <TextInput {...p} keyboardAppearance="dark" placeholderTextColor="#6E8985" style={{ flex: 1, padding: 15, fontSize: 16, color: cor.tinta }} />
        {direita}
      </View>
    </View>
  );
}

export function Botao({ titulo, onPress }: { titulo: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ backgroundColor: cor.verde, borderRadius: 14, padding: 16 }}>
      <Text style={{ color: cor.fundo, textAlign: 'center', fontWeight: '800', fontSize: 16 }}>{titulo}</Text>
    </Pressable>
  );
}

export function Chip({ titulo, ativo, onPress }: { titulo: string; ativo: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ paddingVertical: 11, paddingHorizontal: 18, borderRadius: 24, borderWidth: 1, borderColor: ativo ? cor.verde : cor.linha, backgroundColor: ativo ? cor.verde : cor.botao, opacity: onPress ? 1 : 0.35 }}>
      <Text style={{ color: ativo ? cor.fundo : cor.tinta, textAlign: 'center', fontWeight: ativo ? '700' : '500' }}>{titulo}</Text>
    </Pressable>
  );
}

export function Topo({ titulo, passo, voltar }: { titulo: string; passo: number; voltar: () => void }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={voltar}><Ionicons name="chevron-back" size={24} color={cor.tinta} /></Pressable>
        <Text style={{ flex: 1, textAlign: 'center', fontSize: 19, fontWeight: '700', marginRight: 24, color: cor.tinta }}>{titulo}</Text>
      </View>
      <Text style={{ color: cor.cinza }}>Passo {passo} de 2</Text>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: cor.linha }}>
        <View style={{ height: 8, borderRadius: 4, width: passo === 1 ? '50%' : '100%', backgroundColor: cor.verde }} />
      </View>
    </View>
  );
}
