import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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

export type CatalogExercise = {
  key: string;
  id?: string;
  name: string;
  instructions?: string | null;
  video_url?: string | null;
  favorite?: boolean;
};

export type PrescriptionConfig = {
  sets: string;
  reps: string;
  duration: string;
  frequency: string;
  notes: string;
};

const FREQ_PRESETS = ['1x/dia', '2x/dia', '3x/sem', '5x/sem'];

const resolveStorageVideo = async (rawUrl: string) => {
  const cleaned = rawUrl.replace(/^arquivo:/, '').trim().replace(/^\/+/, '');
  if (cleaned.startsWith('http')) return cleaned;

  const candidates: Array<{ bucket: string; path: string }> = [];
  const firstSlash = cleaned.indexOf('/');
  if (firstSlash > 0) {
    const maybeBucket = cleaned.slice(0, firstSlash);
    const rest = cleaned.slice(firstSlash + 1);
    if (['videos', 'vídeos'].includes(maybeBucket.toLowerCase())) {
      candidates.push({ bucket: maybeBucket, path: rest });
    }
  }
  candidates.push({ bucket: 'videos', path: cleaned });
  candidates.push({ bucket: 'vídeos', path: cleaned });

  for (const c of candidates) {
    const { data, error } = await supabase.storage
      .from(c.bucket)
      .createSignedUrl(c.path, 3600);
    if (!error && data?.signedUrl) return data.signedUrl;
  }
  return null;
};

function MiniPreviewPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.previewVideo}
      nativeControls
      contentFit="contain"
    />
  );
}

export function AtribuirExerciciosModal({
  visible,
  patientName,
  initialSelectedKeys = [],
  onClose,
  onSave,
}: {
  visible: boolean;
  patientName: string;
  initialSelectedKeys?: string[];
  onClose: () => void;
  onSave: (
    exercises: CatalogExercise[],
    config: PrescriptionConfig
  ) => Promise<void> | void;
}) {
  const [items, setItems] = useState<CatalogExercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [selectedKeys, setSelectedKeys] = useState<string[]>(initialSelectedKeys);
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('12');
  const [duration, setDuration] = useState('30');
  const [frequency, setFrequency] = useState('3x/sem');
  const [notes, setNotes] = useState('');

  const [previewItem, setPreviewItem] = useState<CatalogExercise | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setSelectedKeys(initialSelectedKeys);

    let active = true;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase.from('exercises').select('*');
      if (!active) return;
      if (!error && data) {
        const mapped: CatalogExercise[] = (data as any[])
          .map((row, idx) => {
            const key = String(
              row.id ?? row.exercise_id ?? row.uuid ?? row.name ?? row.title ?? idx
            );
            return {
              key,
              id: row.id ?? row.exercise_id ?? row.uuid,
              name: row.name ?? row.title ?? 'Exercício',
              instructions: row.instructions ?? null,
              video_url: row.video_url ?? null,
              favorite: Boolean(row.favorite),
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        setItems(mapped);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [visible, initialSelectedKeys]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (onlyFavorites && !it.favorite) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        (it.instructions ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, query, onlyFavorites]);

  const toggleSelect = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleFavorite = (key: string) => {
    setItems((prev) =>
      prev.map((it) => (it.key === key ? { ...it, favorite: !it.favorite } : it))
    );
  };

  const openPreview = async (item: CatalogExercise) => {
    setPreviewItem(item);
    setPreviewUrl(null);
    if (!item.video_url) return;
    setLoadingPreview(true);
    const url = await resolveStorageVideo(item.video_url);
    setPreviewUrl(url);
    setLoadingPreview(false);
  };

  const handleConfirm = async () => {
    const chosen = items.filter((it) => selectedKeys.includes(it.key));
    setSaving(true);
    try {
      await onSave(chosen, {
        sets: sets.trim() || '3',
        reps: reps.trim() || '12',
        duration: duration.trim() || '30',
        frequency: frequency.trim() || '3x/sem',
        notes: notes.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Prescrever Exercícios</Text>
            <Text style={styles.subtitle}>Paciente: {patientName}</Text>
          </View>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.closeText}>Fechar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.controls}>
          <View style={styles.searchRow}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar exercício..."
              placeholderTextColor={MUTED}
              style={styles.searchInput}
            />
            <TouchableOpacity
              style={[styles.chip, onlyFavorites && styles.chipActive]}
              onPress={() => setOnlyFavorites((v) => !v)}
            >
              <Text style={[styles.chipText, onlyFavorites && styles.chipTextActive]}>
                {onlyFavorites ? '★ Fav' : '☆ Fav'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.prescriptionRow}>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Séries</Text>
              <TextInput
                value={sets}
                onChangeText={(t) => setSets(t.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                maxLength={2}
                placeholder="3"
                placeholderTextColor={MUTED}
                style={styles.fieldInput}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Reps</Text>
              <TextInput
                value={reps}
                onChangeText={(t) => setReps(t.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                maxLength={3}
                placeholder="12"
                placeholderTextColor={MUTED}
                style={styles.fieldInput}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Duração (s)</Text>
              <TextInput
                value={duration}
                onChangeText={(t) => setDuration(t.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                maxLength={3}
                placeholder="30"
                placeholderTextColor={MUTED}
                style={styles.fieldInput}
              />
            </View>
            <View style={[styles.field, { flex: 1.4 }]}>
              <Text style={styles.fieldLabel}>Frequência</Text>
              <TextInput
                value={frequency}
                onChangeText={setFrequency}
                keyboardType="default"
                autoCorrect={false}
                placeholder="3x/sem"
                placeholderTextColor={MUTED}
                style={styles.fieldInput}
              />
            </View>
          </View>

          <View style={styles.freqChips}>
            {FREQ_PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset}
                style={[styles.freqChip, frequency === preset && styles.freqChipActive]}
                onPress={() => setFrequency(preset)}
              >
                <Text
                  style={[
                    styles.freqChipText,
                    frequency === preset && styles.freqChipTextActive,
                  ]}
                >
                  {preset}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Observações para o paciente (opcional)..."
            placeholderTextColor={MUTED}
            style={styles.notesInput}
          />
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={ACCENT} />
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(it) => it.key}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            renderItem={({ item }) => {
              const selected = selectedKeys.includes(item.key);
              return (
                <TouchableOpacity
                  style={[styles.card, selected && styles.cardSelected]}
                  onPress={() => toggleSelect(item.key)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.checkBox, selected && styles.checkBoxActive]}>
                    <Text style={styles.checkText}>{selected ? '✓' : ''}</Text>
                  </View>

                  <View style={styles.cardBody}>
                    <Text style={styles.cardTitle} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <View style={styles.cardActions}>
                      {item.video_url ? (
                        <TouchableOpacity
                          style={styles.previewPill}
                          onPress={() => openPreview(item)}
                        >
                          <Text style={styles.previewPillText}>▶ Prévia</Text>
                        </TouchableOpacity>
                      ) : (
                        <Text style={styles.noVideo}>Sem vídeo</Text>
                      )}
                    </View>
                  </View>

                  <TouchableOpacity
                    onPress={() => toggleFavorite(item.key)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={[styles.star, item.favorite && styles.starActive]}>
                      {item.favorite ? '★' : '☆'}
                    </Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            }}
          />
        )}

        <View style={styles.footer}>
          <Text style={styles.selectedCount}>
            {selectedKeys.length} selecionado(s)
          </Text>
          <TouchableOpacity
            style={[
              styles.saveBtn,
              (selectedKeys.length === 0 || saving) && styles.saveBtnDisabled,
            ]}
            disabled={selectedKeys.length === 0 || saving}
            onPress={handleConfirm}
          >
            <Text style={styles.saveBtnText}>
              {saving ? 'Salvando...' : 'Adicionar ao paciente'}
            </Text>
          </TouchableOpacity>
        </View>

        <Modal
          visible={Boolean(previewItem)}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewItem(null)}
        >
          <View style={styles.previewBackdrop}>
            <View style={styles.previewCard}>
              <View style={styles.previewHeader}>
                <Text style={styles.previewTitle} numberOfLines={1}>
                  {previewItem?.name}
                </Text>
                <TouchableOpacity onPress={() => setPreviewItem(null)}>
                  <Text style={styles.closeText}>Fechar</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.previewPlayerBox}>
                {loadingPreview ? (
                  <ActivityIndicator size="large" color={ACCENT} />
                ) : previewUrl ? (
                  <MiniPreviewPlayer uri={previewUrl} />
                ) : (
                  <Text style={styles.noVideo}>Vídeo indisponível</Text>
                )}
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG, paddingTop: 54 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  title: { color: TEXT, fontSize: 22, fontWeight: '700' },
  subtitle: { color: MUTED, fontSize: 13, marginTop: 2 },
  closeText: { color: '#5EEAD4', fontSize: 15, fontWeight: '600' },
  controls: { paddingHorizontal: 16, gap: 10, paddingBottom: 12 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  searchInput: {
    flex: 1,
    height: 46,
    backgroundColor: SURFACE,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 14,
    color: TEXT,
    fontSize: 15,
  },
  chip: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: ACCENT_SOFT, borderColor: ACCENT },
  chipText: { color: MUTED, fontWeight: '600', fontSize: 13 },
  chipTextActive: { color: '#5EEAD4' },
  prescriptionRow: { flexDirection: 'row', gap: 8 },
  field: {
    flex: 1,
    backgroundColor: SURFACE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  fieldLabel: { color: MUTED, fontSize: 11, fontWeight: '600' },
  fieldInput: { color: TEXT, fontSize: 14, paddingTop: 2 },
  freqChips: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  freqChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
  },
  freqChipActive: { backgroundColor: ACCENT_SOFT, borderColor: ACCENT },
  freqChipText: { color: MUTED, fontSize: 12, fontWeight: '600' },
  freqChipTextActive: { color: '#5EEAD4' },
  notesInput: {
    backgroundColor: SURFACE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: TEXT,
    fontSize: 14,
  },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SURFACE,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 14,
    marginBottom: 10,
  },
  cardSelected: {
    borderColor: ACCENT,
    backgroundColor: SURFACE_ELEVATED,
  },
  checkBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: BORDER,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  checkBoxActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  checkText: { color: BG, fontWeight: '800', fontSize: 15 },
  cardBody: { flex: 1, marginRight: 10 },
  cardTitle: { color: TEXT, fontSize: 16, fontWeight: '600' },
  cardActions: { flexDirection: 'row', marginTop: 6, alignItems: 'center' },
  previewPill: {
    backgroundColor: ACCENT_SOFT,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  previewPillText: { color: '#5EEAD4', fontSize: 12, fontWeight: '600' },
  noVideo: { color: MUTED, fontSize: 12 },
  star: { fontSize: 22, color: '#64748B' },
  starActive: { color: '#FBBF24' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    paddingBottom: 28,
    backgroundColor: SURFACE,
    borderTopWidth: 1,
    borderColor: BORDER,
  },
  selectedCount: { color: TEXT, fontSize: 14, fontWeight: '600' },
  saveBtn: {
    backgroundColor: ACCENT,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
  },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { color: BG, fontWeight: '700', fontSize: 15 },
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 18,
  },
  previewCard: {
    backgroundColor: SURFACE,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: 'hidden',
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
  },
  previewTitle: { color: TEXT, fontSize: 16, fontWeight: '600', flex: 1, marginRight: 10 },
  previewPlayerBox: {
    height: 240,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewVideo: { width: '100%', height: '100%' },
});
