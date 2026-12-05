import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export default function NewGroupScreen() {
  const { profiles, user, createGroup } = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const [step, setStep] = useState<'people' | 'name'>('people');
  const [picked, setPicked] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const people = profiles.filter((profile) => profile.id !== user?.id);

  const toggle = (id: string) => {
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title={step === 'people' ? 'Add participants' : 'Name the group'} onBack={() => (step === 'name' ? setStep('people') : router.back())} />
      {step === 'people' ? (
        <>
          <FlatList
            data={people}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const selected = picked.includes(item.id);
              return (
                <Pressable onPress={() => toggle(item.id)} style={styles.row}>
                  <Avatar name={item.displayName} color={item.avatarColor} uri={item.avatarUrl} />
                  <Text style={{ flex: 1, color: colors.text, fontSize: 16 }}>{item.displayName}</Text>
                  <View style={[styles.check, { borderColor: colors.accent, backgroundColor: selected ? colors.accent : 'transparent' }]} />
                </Pressable>
              );
            }}
          />
          <Pressable disabled={picked.length === 0} onPress={() => setStep('name')} style={[styles.next, { opacity: picked.length ? 1 : 0.4 }]}>
            <Text style={styles.nextText}>Next · {picked.length} selected</Text>
          </Pressable>
        </>
      ) : (
        <View style={{ padding: 16 }}>
          <TextInput value={title} onChangeText={setTitle} placeholder="Group subject" placeholderTextColor={colors.muted} style={[styles.input, { color: colors.text, backgroundColor: colors.search }]} />
          {error ? <Text style={{ color: colors.danger, marginBottom: 8 }}>{error}</Text> : null}
          <Pressable
            onPress={() => {
              void createGroup(title, picked)
                .then((id) => router.replace(`/chat/${id}`))
                .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'Could not create the group'));
            }}
            style={[styles.next, { opacity: title.trim() ? 1 : 0.4 }]}
            disabled={!title.trim()}
          >
            <Text style={styles.nextText}>Create group</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2 },
  next: { margin: 16, backgroundColor: '#008069', borderRadius: 14, alignItems: 'center', paddingVertical: 14 },
  nextText: { color: '#fff', fontWeight: '800' },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 18, marginBottom: 12 },
});
