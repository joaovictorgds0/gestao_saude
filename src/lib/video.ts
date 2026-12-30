import * as ImagePicker from 'expo-image-picker';
import { supabase } from './supabase';

export async function enviarVideo(clinicId: string): Promise<string | null> {
  try {
    // Abrir galeria do celular
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      allowsEditing: false,
      quality: 1,
    });

    // Usuário cancelou
    if (resultado.canceled || !resultado.assets?.length) {
      return null;
    }

    const video = resultado.assets[0];

    // Converter vídeo para ArrayBuffer
    const resposta = await fetch(video.uri);
    if (!resposta.ok) {
      throw new Error('Não foi possível acessar o vídeo selecionado.');
    }

    const arquivo = await resposta.arrayBuffer();

    // Identificar extensão e tipo
    const extensao = video.fileName?.split('.').pop()?.toLowerCase()
      || (video.mimeType === 'video/quicktime' ? 'mov' : 'mp4');

    const tipo = video.mimeType || 'video/mp4';

    // Criar caminho exclusivo
    const nomeArquivo = `${Date.now()}-${Math.random().toString(36).slice(2)}.${extensao}`;
    const caminho = `${clinicId}/${nomeArquivo}`;

    // Enviar para Supabase Storage
    const { error } = await supabase.storage
      .from('videos')
      .upload(caminho, arquivo, {
        contentType: tipo,
        upsert: false,
      });

    if (error) {
      throw new Error(`Erro no upload: ${error.message}`);
    }

    // Obter URL pública
    const { data } = supabase.storage
      .from('videos')
      .getPublicUrl(caminho);

    return data.publicUrl;

  } catch (erro: any) {
    console.error('Erro ao enviar vídeo:', erro);
    throw erro;
  }
}
