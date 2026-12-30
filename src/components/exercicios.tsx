import Miniatura from './miniatura';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { supabase } from '../lib/supabase';

const BG = '#071316';
const SURFACE = '#0E1F24';
const SURFACE_ELEVATED = '#142B32';
const BORDER = '#1E3A42';
const ACCENT = '#14B8A6';
const ACCENT_SOFT = 'rgba(20, 184, 166, 0.16)';
const TEXT = '#F1F5F9';
const MUTED = '#94A3B8';

export type ExerciseItem = {
  id?: string;
  exercise_id?: string;
  uuid?: string;
  name?: string;
  title?: string;
  instructions?: string | null;
  video_url?: string | null;
  thumbnailUrl?: string | null;
  image_url?: string | null;
  photo_url?: string | null;
  favorite?: boolean;
};

function ExpoVideoPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.videoPlayer}
      nativeControls
      contentFit="contain"
    />
  );
}

const getItemKey = (item: ExerciseItem, index: number) =>
  String(item.id ?? item.exercise_id ?? item.uuid ?? item.name ?? item.title ?? index);

const resolveStorageVideo = async (rawUrl: string) => {
  const cleaned = rawUrl.replace(/^arquivo:/, "").trim().replace(/^\/+/, "");
  if (cleaned.startsWith("http")) return { url: cleaned, error: null as string | null };

  const candidates: Array<{ bucket: string; path: string }> = [];
  const firstSlash = cleaned.indexOf("/");
  if (firstSlash > 0) {
    const maybeBucket = cleaned.slice(0, firstSlash);
    const rest = cleaned.slice(firstSlash + 1);
    if (["videos", "vídeos"].includes(maybeBucket.toLowerCase())) {
      candidates.push({ bucket: maybeBucket, path: rest });
    }
  }
  candidates.push({ bucket: "videos", path: cleaned });
  candidates.push({ bucket: "vídeos", path: cleaned });

  let lastError = "bucket name invalid";
  for (const c of candidates) {
    const { data, error } = await supabase.storage.from(c.bucket).createSignedUrl(c.path, 3600);
    if (!error && data?.signedUrl) {
      return { url: data.signedUrl, error: null };
    }
    if (error?.message) lastError = `${c.bucket}/${c.path}: ${error.message}`;
  }
  return { url: null, error: lastError };
};

const getItemName = (item: ExerciseItem) => item.name ?? item.title ?? 'Exercício';

export function Exercicios({
  items,
  onSelect,
  onToggleFavorite,
}: {
  items?: ExerciseItem[];
  onSelect?: (item: ExerciseItem, signedUrl: string | null) => void;
  onToggleFavorite?: (item: ExerciseItem) => void;
}) {
  const listRef = useRef<FlatList<ExerciseItem>>(null);
  const [data, setData] = useState<ExerciseItem[]>(items ?? []);
  const [loading, setLoading] = useState(!items);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showTop, setShowTop] = useState(false);

  const [query, setQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [playerOpen, setPlayerOpen] = useState(false);
  const [playerTitle, setPlayerTitle] = useState('');
  const [playerInstructions, setPlayerInstructions] = useState<string | null>(null);
  const [playerUrl, setPlayerUrl] = useState<string | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [openingVideo, setOpeningVideo] = useState(false);

  useEffect(() => {
    if (items) {
      setData(items);
      setLoading(false);
      return;
    }

    let active = true;
    (async () => {
      setLoading(true);
      setErrorMsg(null);
      const { data: rows, error } = await supabase.from('exercises').select('*');

      if (!active) return;
      if (error) {
        setErrorMsg(error.message);
        setData([]);
      } else {
        const list = (rows ?? []) as ExerciseItem[];
        list.sort((a, b) => getItemName(a).localeCompare(getItemName(b), 'pt-BR'));
        setData(list);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [items]);

  const filteredData = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.filter((item) => {
      if (onlyFavorites && !item.favorite) return false;
      if (!q) return true;
      const name = getItemName(item).toLowerCase();
      const inst = (item.instructions ?? '').toLowerCase();
      return name.includes(q) || inst.includes(q);
    });
  }, [data, query, onlyFavorites]);

  const handlePress = async (item: ExerciseItem) => {
    setPlayerTitle(getItemName(item));
    setPlayerInstructions(item.instructions ?? null);
    setPlayerUrl(null);
    setPlayerError(null);
    setPlayerOpen(true);
    setOpeningVideo(true);

    if (!item.video_url) {
      setPlayerError("Este exercício não tem video_url cadastrado.");
      setOpeningVideo(false);
      onSelect?.(item, null);
      return;
    }

    const resolved = await resolveStorageVideo(item.video_url);
    if (resolved.error) {
      setPlayerError(`Storage (${resolved.error})`);
      setPlayerUrl(null);
      setOpeningVideo(false);
      onSelect?.(item, null);
      return;
    }

    if (!resolved.url) {
      setPlayerError("URL assinada vazia.");
      setPlayerUrl(null);
      setOpeningVideo(false);
      onSelect?.(item, null);
      return;
    }

    setPlayerUrl(resolved.url);
    setOpeningVideo(false);
    onSelect?.(item, resolved.url);
  };

  const handleFavorite = (item: ExerciseItem, index: number) => {
    const targetKey = getItemKey(item, index);
    setData((prev) =>
      prev.map((row, idx) =>
        getItemKey(row, idx) === targetKey ? { ...row, favorite: !row.favorite } : row
      )
    );
    onToggleFavorite?.(item);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={ACCENT} />
      </View>
    );
  }

  if (errorMsg) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Erro ao carregar: {errorMsg}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        ref={listRef}
        data={filteredData}
        keyExtractor={getItemKey}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        onScroll={(e) => setShowTop(e.nativeEvent.contentOffset.y > 260)}
        scrollEventThrottle={16}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <View>
                <Text style={styles.titleMain}>Exercícios</Text>
                <Text style={styles.subtitle}>
                  {filteredData.length} de {data.length} vídeos na biblioteca
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.chip, onlyFavorites && styles.chipActive]}
                onPress={() => setOnlyFavorites((v) => !v)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, onlyFavorites && styles.chipTextActive]}>
                  {onlyFavorites ? '★ Favoritos' : '☆ Favoritos'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchBox}>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar exercício ou orientação..."
                placeholderTextColor={MUTED}
                style={styles.searchInput}
              />
              {query.length > 0 && (
                <TouchableOpacity onPress={() => setQuery('')}>
                  <Text style={styles.clearText}>Limpar</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={styles.emptyText}>
              {onlyFavorites || query
                ? 'Nenhum exercício corresponde ao filtro.'
                : 'Nenhum exercício encontrado.'}
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => handlePress(item)}
            activeOpacity={0.85}
          >
            <View style={[styles.thumb, { overflow: 'hidden' }]}>
              {item.thumbnailUrl ? (
                <Image source={{ uri: item.thumbnailUrl }} style={styles.thumbImg} />
              ) : item.video_url ? (
                <Miniatura url={item.video_url} tamanho={34} />
              ) : (
                <View style={styles.thumbBadge}>
                  <Text style={styles.playIcon}>▶</Text>
                </View>
              )}
            </View>

            <View style={styles.content}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {getItemName(item)}
              </Text>
              <View style={styles.metaRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {item.video_url ? 'MP4 · Assistir' : 'Sem vídeo'}
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={styles.favBtn}
              onPress={() => handleFavorite(item, index)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={[styles.star, item.favorite && styles.starActive]}>
                {item.favorite ? '★' : '☆'}
              </Text>
            </TouchableOpacity>
          </TouchableOpacity>
        )}
      />

      {showTop && (
        <TouchableOpacity
          style={styles.topBtn}
          onPress={() =>
            listRef.current?.scrollToOffset({ offset: 0, animated: true })
          }
          activeOpacity={0.85}
        >
          <Text style={styles.topBtnText}>↑</Text>
        </TouchableOpacity>
      )}

      <Modal
        visible={playerOpen}
        animationType="slide"
        onRequestClose={() => setPlayerOpen(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {playerTitle}
            </Text>
            <TouchableOpacity onPress={() => setPlayerOpen(false)}>
              <Text style={styles.closeText}>Fechar</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.playerBox}>
            {openingVideo ? (
              <ActivityIndicator size="large" color={ACCENT} />
            ) : playerUrl ? (
              <ExpoVideoPlayer uri={playerUrl} />
            ) : (
              <View style={styles.fallbackBox}>
                <Text style={styles.fallbackText}>
                  {playerError ?? 'Não foi possível gerar o link do vídeo.'}
                </Text>
                {playerUrl ? (
                  <TouchableOpacity
                    style={styles.openBtn}
                    onPress={() => Linking.openURL(playerUrl)}
                  >
                    <Text style={styles.openBtnText}>Abrir vídeo</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )}
          </View>

          {playerInstructions ? (
            <View style={styles.instructionsBox}>
              <Text style={styles.instructionsLabel}>Orientação clínica</Text>
              <Text style={styles.instructions}>{playerInstructions}</Text>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

export default Exercicios;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyText: { color: MUTED, fontSize: 15, textAlign: 'center' },
  list: { paddingHorizontal: 14, paddingTop: 22, paddingBottom: 132 },
  header: { marginBottom: 18, gap: 14 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleMain: { fontSize: 28, fontWeight: '700', color: TEXT, letterSpacing: -0.4 },
  subtitle: { fontSize: 14, color: MUTED, marginTop: 3 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
  },
  chipActive: {
    backgroundColor: ACCENT_SOFT,
    borderColor: ACCENT,
  },
  chipText: { fontSize: 13, fontWeight: '600', color: MUTED },
  chipTextActive: { color: '#5EEAD4' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SURFACE,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 16,
    height: 52,
  },
  searchInput: { flex: 1, color: TEXT, fontSize: 16 },
  clearText: { color: '#5EEAD4', fontSize: 13, fontWeight: '600', marginLeft: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SURFACE,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: BORDER,
  },
  thumb: {
    width: 82,
    height: 82,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: SURFACE_ELEVATED,
  },
  thumbImg: { width: '100%', height: '100%', resizeMode: 'cover' },
  thumbBadge: {
    flex: 1,
    backgroundColor: ACCENT_SOFT,
    borderWidth: 1,
    borderColor: 'rgba(20, 184, 166, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playIcon: { color: '#5EEAD4', fontSize: 22, marginLeft: 3 },
  content: { flex: 1, marginHorizontal: 14 },
  cardTitle: { fontSize: 17, fontWeight: '600', color: TEXT, lineHeight: 23 },
  metaRow: { flexDirection: 'row', marginTop: 8 },
  badge: {
    backgroundColor: SURFACE_ELEVATED,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: { fontSize: 12, color: '#5EEAD4', fontWeight: '600' },
  favBtn: { padding: 6 },
  star: { fontSize: 26, color: '#64748B' },
  starActive: { color: '#FBBF24' },
  topBtn: {
    position: 'absolute',
    right: 18,
    bottom: 108,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: SURFACE_ELEVATED,
    borderWidth: 1,
    borderColor: ACCENT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBtnText: { color: '#5EEAD4', fontSize: 22, fontWeight: '700' },
  modalContainer: { flex: 1, backgroundColor: BG, paddingTop: 60 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  modalTitle: { color: TEXT, fontSize: 19, fontWeight: '600', flex: 1, marginRight: 12 },
  closeText: { color: '#5EEAD4', fontSize: 16, fontWeight: '600' },
  playerBox: {
    height: 300,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoPlayer: { width: '100%', height: '100%' },
  fallbackBox: { alignItems: 'center', padding: 24 },
  fallbackText: { color: MUTED, fontSize: 15, textAlign: 'center', marginBottom: 14 },
  openBtn: {
    backgroundColor: ACCENT,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  openBtnText: { color: BG, fontWeight: '700', fontSize: 15 },
  instructionsBox: {
    margin: 18,
    padding: 18,
    borderRadius: 16,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
  },
  instructionsLabel: { color: '#5EEAD4', fontSize: 13, fontWeight: '700', marginBottom: 8 },
  instructions: { color: '#E2E8F0', fontSize: 15, lineHeight: 23 },
});
