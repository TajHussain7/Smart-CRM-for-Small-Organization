import { RefreshButton } from '../mobile-ui';
import { Text, TextInput } from '@/components/responsive-text';
import { listStudents } from '@/api/students';
import { sessions, staff, save } from '@/api/workspace';
import { useLive } from '../live-data';
import { StatusActions } from '../status-actions';
import { SchoolBottomNav } from '../school/school-navigation';
import AccountButton from '../account-button';

import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

async function training() {
  const [students, users, items] = await Promise.all([
    listStudents(),
    staff(),
    sessions(),
  ]);
  return { students, users, items };
}
const types = [
  'Strength Training',
  'Personal Training',
  'Yoga & Pilates',
  'Cardio Training',
];
const times = [
  '07:00 AM',
  '08:00 AM',
  '09:00 AM',
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '01:00 PM',
  '02:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
  '06:00 PM',
];

function monthDays(year: number, month: number) {
  const first = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: first + count }, (_, i) =>
    i < first ? null : new Date(year, month, i - first + 1),
  );
}

function SessionCalendar({
  selected,
  onSelect,
}: {
  selected: Date | null;
  onSelect: (day: Date) => void;
}) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [cursor, setCursor] = useState(() => selected ?? today);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const canGoBack = new Date(year, month, 1) > today;
  const changeMonth = (offset: number) => setCursor(new Date(year, month + offset, 1));

  return (
    <View style={s.calendar}>
      <View style={s.monthRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          disabled={!canGoBack}
          style={s.monthButton}
          onPress={() => changeMonth(-1)}
        >
          <Ionicons name="chevron-back" size={21} color={canGoBack ? '#0754d5' : '#c3ccda'} />
        </Pressable>
        <Text style={s.trainerName}>
          {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          style={s.monthButton}
          onPress={() => changeMonth(1)}
        >
          <Ionicons name="chevron-forward" size={21} color="#0754d5" />
        </Pressable>
      </View>
      <View style={s.days}>
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((name) => (
          <View key={name} style={s.day}>
            <Text style={s.trainerRole}>{name}</Text>
          </View>
        ))}
        {monthDays(year, month).map((day, index) => {
          if (!day) return <View key={index} style={s.day} />;
          const active = selected?.getTime() === day.getTime();
          const past = day < today;
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={day.toDateString()}
              accessibilityState={{ selected: active, disabled: past }}
              disabled={past}
              style={[s.day, active && s.chosenDay]}
              onPress={() => onSelect(day)}
            >
              <Text style={{ color: active ? 'white' : past ? '#99a5ba' : '#16355e' }}>
                {day.getDate()}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TrainingSessionsScreen() {
  const { data, control, feedback, submit, saving, refresh, loading } =
    useLive(training);
  const trainers = (data?.users ?? []).map((user) => ({
    id: user._id,
    name: user.name,
    role: 'Workspace staff',
    initials: user.name.slice(0, 2),
  }));
  const studentList = (data?.students ?? []).map((student) => ({
    ...student,
    id: student._id,
    studentCode: student.studentId,
    planLabel: 'Class ' + student.grade,
    initials: student.name
      .split(' ')
      .map((n) => n[0])
      .join(''),
  }));
  const [studentId, setStudentId] = useState('');
  const [query, setQuery] = useState('');
  const student = studentList.find((item) => item.id === studentId);
  const term = query.trim().toLowerCase();
  const matchingStudents = term
    ? studentList.filter((item) =>
        (item.name + ' ' + item.studentCode).toLowerCase().includes(term),
      )
    : [];
  const [date, setDate] = useState<Date | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [time, setTime] = useState('10:00 AM');
  const [trainer, setTrainer] = useState('');
  const [type, setType] = useState(types[0]);
  const [picker, setPicker] = useState<'time' | 'type' | null>(null);
  const [error, setError] = useState('');
  async function book() {
    if (!student) {
      setError('Select a student from student records.');
      return;
    }
    if (!date) {
      setError('Select a session date.');
      return;
    }
    const parsed = new Date(date.getTime());
    const [clock, period] = time.split(' ');
    const [hours, minutes] = clock.split(':').map(Number);
    parsed.setHours((hours % 12) + (period === 'PM' ? 12 : 0), minutes);
    if (parsed <= new Date()) {
      setError('Choose a future session date and time.');
      return;
    }
    const chosen = trainers.find((t) => t.id === trainer);
    if (!chosen) {
      setError('Select a trainer.');
      return;
    }
    setError('');
    const ok = await submit(
      () =>
        save('/school/gym/sessions', {
          studentId: student._id,
          staffName: chosen.name,
          scheduledAt: parsed.toISOString(),
          notes: type,
        }),
      'Session booked.',
    );
    if (ok) setDate(null);
  }
  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView
        style={s.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to dashboard"
            style={s.back}
            onPress={() => router.replace('/school-dashboard')}
          >
            <Ionicons name="arrow-back" color="#0754d5" size={22} />
          </Pressable>
          <Text style={s.headerTitle}>Training</Text>
          <RefreshButton onPress={refresh} busy={loading || saving} />
          <AccountButton />
        </View>
        <ScrollView
          refreshControl={control}
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.banner}>
            <Image
              source={require('../../../assets/images/gym-training.jpg')}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              accessibilityLabel="Gym training equipment"
            />
            <View style={s.bannerShade} />
            <Text style={s.bannerTitle}>Schedule Personal Training</Text>
          </View>
          <View style={s.card}>
            <Pressable onPress={() => router.push('/gym-members')}>
              <Text style={s.trainerName}>
                Gym Members &amp; Renewal{' '}
                <Ionicons name="chevron-forward" size={16} />
              </Text>
            </Pressable>
            <Text style={s.section}>SELECT STUDENT</Text>
            <View style={s.inputWrap}>
              <TextInput
                accessibilityLabel="Search students by name or ID"
                placeholder="Search name or student ID"
                style={s.input}
                value={query}
                onChangeText={(text) => {
                  setQuery(text);
                  setStudentId('');
                }}
                autoCapitalize="none"
              />
            </View>
            {matchingStudents.length > 0 && (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.trainers}
              >
                {matchingStudents.map((item) => {
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: item.id === studentId }}
                      accessibilityLabel={`${item.name}, ${item.studentCode}`}
                      style={[
                        s.trainer,
                        item.id === studentId && s.selectedTrainer,
                      ]}
                      onPress={() => {
                        setStudentId(item.id);
                        setQuery('');
                        Keyboard.dismiss();
                        setError('');
                      }}
                    >
                      <View
                        style={[
                          s.avatar,
                          item.id === studentId && s.selectedAvatar,
                        ]}
                      >
                        <Text
                          style={[
                            s.initials,
                            item.id === studentId && { color: 'white' },
                          ]}
                        >
                          {item.initials}
                        </Text>
                      </View>
                      <View>
                        <Text style={s.trainerName}>{item.name}</Text>
                        <Text style={s.trainerRole}>
                          {item.studentCode} · {item.planLabel}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            {!!term && !matchingStudents.length && (
              <Text style={s.label}>No matching students.</Text>
            )}
            <Text style={s.label}>
              {student
                ? `Selected: ${student.name} · ${student.studentCode}`
                : 'Search by name or ID to select a student.'}
            </Text>
          </View>
          <View style={s.card}>
            <Text style={s.section}>SELECT DATE & TIME</Text>
            <Text style={s.label}>Session Date</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={date ? 'Session date: ' + date.toDateString() : 'Select session date'}
              accessibilityState={{ expanded: calendarOpen }}
              style={s.inputWrap}
              onPress={() => {
                Keyboard.dismiss();
                setCalendarOpen((open) => !open);
              }}
            >
              <Text style={s.inputText}>
                {date ? date.toDateString() : 'Select date'}
              </Text>
              <Ionicons name="calendar-outline" size={21} color="#0754d5" />
            </Pressable>
            {calendarOpen && (
              <SessionCalendar
                selected={date}
                onSelect={(day) => {
                  setDate(day);
                  setCalendarOpen(false);
                  setError('');
                }}
              />
            )}
            <Text style={s.label}>Session Time</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Session time: ${time}`}
              style={s.inputWrap}
              onPress={() => setPicker('time')}
            >
              <Text style={s.inputText}>{time}</Text>
              <Ionicons name="time-outline" size={21} color="#717b90" />
            </Pressable>
          </View>
          <View style={s.card}>
            <Text style={s.section}>BOOKING DETAILS</Text>
            <Text style={s.label}>Select Trainer</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.trainers}
            >
              {trainers.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: trainer === item.id }}
                  accessibilityLabel={`${item.name}, ${item.role}`}
                  style={[s.trainer, trainer === item.id && s.selectedTrainer]}
                  onPress={() => {
                    setTrainer(item.id);
                  }}
                >
                  <View
                    style={[s.avatar, trainer === item.id && s.selectedAvatar]}
                  >
                    <Text
                      style={[
                        s.initials,
                        trainer === item.id && { color: 'white' },
                      ]}
                    >
                      {item.initials}
                    </Text>
                  </View>
                  <View>
                    <Text style={s.trainerName}>{item.name}</Text>
                    <Text style={s.trainerRole}>{item.role}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={s.label}>Session Type</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Session type: ${type}`}
              style={s.inputWrap}
              onPress={() => setPicker('type')}
            >
              <Text style={s.inputText}>{type}</Text>
              <Ionicons name="chevron-down" size={20} color="#717b90" />
            </Pressable>
          </View>
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [s.book, pressed && { opacity: 0.8 }]}
            disabled={saving}
            onPress={book}
          >
            <Ionicons name="calendar-outline" size={21} color="white" />
            <Text style={s.bookText}>Book Session</Text>
          </Pressable>
          {feedback}
          <Text style={s.section}>TRAINING SESSIONS</Text>
          {data?.items.length === 0 && <Text>No sessions yet.</Text>}
          {data?.items.map((item) => (
            <View key={item._id} style={s.card}>
              <Text style={s.trainerName}>
                {item.studentId?.name} · {item.staffName}
              </Text>
              <Text>{new Date(item.scheduledAt).toLocaleString()}</Text>
              <Text>
                {item.notes} · {item.status}
              </Text>
              <StatusActions
                status={item.status}
                disabled={saving}
                change={(status) =>
                  submit(
                    () =>
                      save(
                        '/school/gym/sessions/' + item._id + '/status',
                        { status },
                        'PATCH',
                      ),
                    'Session updated.',
                  )
                }
              />
            </View>
          ))}
        </ScrollView>
        <SchoolBottomNav />
        <Modal
          visible={picker !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setPicker(null)}
        >
          <View style={s.overlay}>
            <View style={s.dialog} accessibilityViewIsModal>
              <View style={s.dialogHeader}>
                <Text style={s.headerTitle}>
                  {picker === 'time'
                    ? 'Select Session Time'
                    : 'Select Session Type'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close options"
                  style={s.back}
                  onPress={() => setPicker(null)}
                >
                  <Ionicons name="close" size={24} />
                </Pressable>
              </View>
              <ScrollView>
                {(picker === 'time' ? times : types).map((value) => (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: value === (picker === 'time' ? time : type),
                    }}
                    style={s.option}
                    key={value}
                    onPress={() => {
                      if (picker === 'time') setTime(value);
                      else setType(value);
                      setPicker(null);
                    }}
                  >
                    <Text style={s.inputText}>{value}</Text>
                    {value === (picker === 'time' ? time : type) && (
                      <Ionicons name="checkmark" color="#0754d5" size={20} />
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f7f9fc' },
  header: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: '#dbe1ed',
    paddingHorizontal: 12,
    gap: 8,
  },
  back: {
    minHeight: 44,
    minWidth: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendar: { marginBottom: 14, backgroundColor: '#f5f8fe', borderRadius: 14, padding: 4 },
  monthRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  monthButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  days: { flexDirection: 'row', flexWrap: 'wrap' },
  day: { width: '14.28%', minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  chosenDay: { backgroundColor: '#0754d5', borderRadius: 12 },
  headerTitle: { fontSize: 19, fontWeight: '600', color: '#0754d5' },
  content: {
    padding: 16,
    gap: 12,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: 30,
  },
  banner: {
    height: 185,
    borderRadius: 10,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: '#123b43',
  },
  bannerShade: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#00313b55',
  },
  bannerTitle: {
    color: 'white',
    fontSize: 23,
    padding: 16,
    backgroundColor: '#001b3066',
  },
  card: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#d3dbea',
    borderRadius: 9,
    padding: 15,
    boxShadow: '0 2px 4px #20385808',
  },
  section: {
    fontSize: 11,
    letterSpacing: 1,
    fontWeight: '600',
    color: '#4f5c75',
    marginBottom: 16,
  },
  label: { fontSize: 11, color: '#5c6880', marginBottom: 7 },
  inputWrap: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#cdd6e6',
    borderRadius: 7,
    backgroundColor: '#f7f9fc',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    marginBottom: 12,
    gap: 10,
  },
  input: { flex: 1, minHeight: 46, fontSize: 14, color: '#3b465c' },
  inputText: { color: '#3b465c', fontSize: 14, flex: 1 },
  trainers: { gap: 10, padding: 2, paddingBottom: 18 },
  trainer: {
    borderWidth: 1,
    borderColor: '#d3dbea',
    borderRadius: 9,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f7f9fc',
    minWidth: 186,
  },
  selectedTrainer: {
    borderColor: '#2865ee',
    borderWidth: 2,
    padding: 10,
    backgroundColor: '#e7efff',
  },
  avatar: {
    width: 39,
    height: 39,
    borderRadius: 20,
    backgroundColor: '#d9e6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedAvatar: { backgroundColor: '#2865ee' },
  initials: { color: '#8096b8', fontSize: 14, fontWeight: '600' },
  trainerName: { fontSize: 12, fontWeight: '600', color: '#34486e' },
  trainerRole: { fontSize: 10, color: '#8494af', marginTop: 3 },
  reminder: {
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: '#dce7ff',
    borderRadius: 8,
    padding: 16,
    backgroundColor: '#edf3ff',
  },
  bell: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#dce8ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderTitle: { color: '#536580', fontSize: 12, fontWeight: '600' },
  reminderText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#8493ab',
    marginTop: 5,
  },
  book: {
    minHeight: 54,
    backgroundColor: '#0754d5',
    borderRadius: 7,
    marginTop: 14,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    alignItems: 'center',
    boxShadow: '0 4px 8px #173e7130',
  },
  bookText: { color: 'white', fontSize: 18, fontWeight: '500' },
  notice: {
    padding: 14,
    borderRadius: 8,
    color: '#24633d',
    backgroundColor: '#e7f8ed',
    lineHeight: 21,
  },
  error: { color: '#ba3442', fontSize: 13 },
  nav: {
    flexDirection: 'row',
    backgroundColor: '#f7f9fc',
    borderTopWidth: 1,
    borderColor: '#dbe1ed',
    padding: 8,
  },
  navButton: { flex: 1, alignItems: 'center', padding: 6, borderRadius: 24 },
  activeNav: { backgroundColor: '#dce9ff' },
  navText: { fontSize: 10, color: '#667085', marginTop: 3 },
  overlay: {
    flex: 1,
    backgroundColor: '#10243c66',
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '75%',
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 14,
  },
  dialogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  option: {
    minHeight: 48,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: '#edf0f6',
  },
});
