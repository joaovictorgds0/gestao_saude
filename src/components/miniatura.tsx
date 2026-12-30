import { Ionicons } from '@expo/vector-icons';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { supabase } from '../lib/supabase';

const cache = new Map<string, string>();
const ytId = (u: string) => u.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)?.[1];

export default function Miniatura({ url, tamanho = 28 }: { url?: string | null; tamanho?: number }) {
  const [uri, setUri] = useState<string | null>(url ? cache.get(url) || null : null);

  useEffect(() => {
    if (!url) return;
    let vivo = true;
    const yt = ytId(url);
    if (yt) { setUri(`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`); return; }
    if (cache.has(url)) { setUri(cache.get(url)!); return; }
    (async () => {
      try {
        let origem = url;
        if (!/^https?:\/\//.test(url)) {
          const { data, error } = await supabase.storage.from('videos').createSignedUrl(url.replace(/^arquivo:/, ''), 600);
          if (error) return;
          origem = data.signedUrl;
        } else if (!/\.(mp4|mov)(\?|$)/i.test(url)) {
          return;
        }
        const r = await VideoThumbnails.getThumbnailAsync(origem, { time: 1000, quality: 0.6 });
        cache.set(url, r.uri);
        if (vivo) setUri(r.uri);
      } catch {}
    })();
    return () => { vivo = false; };
  }, [url]);

  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      {uri ? <Image source={{ uri }} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%' }} /> : null}
      {url ? <Ionicons name="play-circle" size={tamanho} color="#fff" /> : <Ionicons name="barbell-outline" size={tamanho} color="#9DB8B4" />}
    </View>
  );
}
