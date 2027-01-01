import { RecordCard, displayDate } from '@/components/record-card';
import { Calendar } from '@/components/date-picker';
import { RefreshButton } from '../mobile-ui';
import { Text, TextInput } from '@/components/responsive-text';
import { createGymMember, listStudents, type GymPlan } from '@/api/students';
import { sessions, save } from '@/api/workspace';
import { members } from '@/app/gym-members';
import { TimeField, validTime } from '../time-field';
import { Select } from '../workspace-ui';
import { gymPlans } from './plans';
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
  const [students, memberships, items] = await Promise.all([
    listStudents(),
    members(),
    sessions(),
  ]);
  return { students, memberships, items };
}
// Keep trainers and session types in step with the web app:
// web/project/src/gym/TrainingSessions.jsx
const trainers = [
  { id: 'trainer-1', name: 'Zubair Butt', initials: 'ZB', role: 'Head Fitness Trainer' },
  { id: 'trainer-2', name: 'Ayesha Tariq', initials: 'AT', role: 'Aerobics & Strength Coach' },
];
const types = [
  'Strength Training',
  'Personal Training',
  'Cardio & HIIT',
  'Flexibility & Yoga',
];
export default function TrainingSessionsScreen() {
  const { data, control, feedback, submit, saving, refresh, loading } =
    useLive(training);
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
  const membership = data?.memberships.find((m) => m.studentId?._id === studentId);
  const active = !!membership && membership.status !== 'Expired';
  const [plan, setPlan] = useState<GymPlan>('STANDARD');
  const count = (status: string) =>
    data?.items.filter((item) => item.status === status).length ?? '—';
  const term = query.trim().toLowerCase();
  const matchingStudents = term
    ? studentList.filter((item) =>
        (item.name + ' ' + item.studentCode + ' ' + item.guardianPhone).toLowerCase().includes(term),
      )
    : [];
  const [date, setDate] = useState<Date | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [time, setTime] = useState('10:00');
  const [trainer, setTrainer] = useState(trainers[0].id);
  const [type, setType] = useState(types[0]);
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState('');
  async function book() {
    if (!student) {
      setError('Select a student from student records.');
      return;
    }
    if (!membership || !active) {
      setError('Only students with an active gym membership can be assigned a trainer.');
      return;
    }
    if (!date) {
      setError('Select a session date.');
      return;
    }
    if (!validTime(time)) {
      setError('Enter the time in 24-hour format, for example 18:30.');
      return;
    }
    const parsed = new Date(date.getTime());
    const [hours, minutes] = time.split(':').map(Number);
    parsed.setHours(hours, minutes);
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
          notes: `${type} session (${membership.plan} membership)`,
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
          <View style={s.stats}>
            {(
              [
                ['Total', data?.items.length ?? '—'],
                ['Confirmed', count('CONFIRMED')],
                ['In progress', count('IN_PROGRESS')],
                ['Completed', count('COMPLETED')],
              ] as const
            ).map(([label, value]) => (
              <View key={label} style={s.stat}>
                <Text style={s.statValue}>{value}</Text>
                <Text style={s.statLabel}>{label}</Text>
              </View>
            ))}
          </View>
          <View style={s.card}>
            <Pressable onPress={() => router.push('/gym-members')}>
              <Text style={s.trainerName}>
                Gym Members{' '}
                <Ionicons name="chevron-forward" size={16} />
              </Text>
            </Pressable>
            <Text style={s.section}>SELECT STUDENT</Text>
            <View style={s.inputWrap}>
              <TextInput
                accessibilityLabel="Search students by name, ID or guardian phone"
                placeholder="Search name, student ID or phone"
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
            {student && data && (
              <View style={s.membership}>
                <Text style={s.label}>Guardian phone: {student.guardianPhone}</Text>
                <Text style={[s.memberStatus, { color: active ? '#116544' : '#a33136' }]}>
                  {active
                    ? `Active membership (${membership.plan})`
                    : membership
                      ? 'Gym membership expired'
                      : 'No gym membership'}
                </Text>
                {!membership && (
                  <>
                    <Select
                      label="Membership plan"
                      value={plan}
                      options={gymPlans}
                      onChange={(value) => setPlan(value as GymPlan)}
                    />
                    <Pressable
                      accessibilityRole="button"
                      style={[s.secondary, saving && { opacity: 0.5 }]}
                      disabled={saving}
                      onPress={() => {
                        setError('');
                        submit(
                          () =>
                            createGymMember({
                              studentId: student._id,
                              plan,
                              notes: 'Enrolled from Training Session booking',
                            }),
                          'Gym membership added. You can book the session now.',
                        );
                      }}
                    >
                      <Text style={s.secondaryText}>Enroll in Gym Membership</Text>
                    </Pressable>
                  </>
                )}
                {membership && !active && (
                  <Pressable
                    accessibilityRole="button"
                    style={s.secondary}
                    onPress={() =>
                      router.push({ pathname: '/gym-renew/[id]', params: { id: membership._id } })
                    }
                  >
                    <Text style={s.secondaryText}>Renew membership</Text>
                  </Pressable>
                )}
                {feedback}
              </View>
            )}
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
              <Calendar
                futureOnly
                selected={date}
                onSelect={(day) => {
                  setDate(day);
                  setCalendarOpen(false);
                  setError('');
                }}
              />
            )}
            <Text style={s.label}>Session Time (24-hour)</Text>
            <TimeField label="Session time, for example 18:30" value={time} onChange={setTime} />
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
              onPress={() => setPicker(true)}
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
            style={({ pressed }) => [s.book, pressed && { opacity: 0.8 }, !active && { opacity: 0.5 }]}
            disabled={saving || !active}
            onPress={book}
          >
            <Ionicons name="calendar-outline" size={21} color="white" />
            <Text style={s.bookText}>Book Session</Text>
          </Pressable>
          {!student && feedback}
          <Text style={s.section}>TRAINING SESSIONS</Text>
          {data?.items.length === 0 && <Text>No sessions yet.</Text>}
          {data?.items.map((item) => (
            <RecordCard
              key={item._id}
              title={item.studentId?.name || 'Student unavailable'}
              subtitle={item.notes || 'Personal training'}
              status={item.status}
              details={[
                ['calendar-outline', displayDate(new Date(item.scheduledAt))],
                ['time-outline', new Date(item.scheduledAt).toLocaleTimeString('en-US', {
                  hour: 'numeric',
                  minute: '2-digit',
                })],
                ['person-outline', 'Trainer: ' + (item.staffName || 'Unassigned')],
              ]}
            >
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
            </RecordCard>
          ))}
        </ScrollView>
        <SchoolBottomNav />
        <Modal
          visible={picker}
          transparent
          animationType="fade"
          onRequestClose={() => setPicker(false)}
        >
          <View style={s.overlay}>
            <View style={s.dialog} accessibilityViewIsModal>
              <View style={s.dialogHeader}>
                <Text style={s.headerTitle}>
                  Select Session Type
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close options"
                  style={s.back}
                  onPress={() => setPicker(false)}
                >
                  <Ionicons name="close" size={24} />
                </Pressable>
              </View>
              <ScrollView>
                {types.map((value) => (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: value === type,
                    }}
                    style={s.option}
                    key={value}
                    onPress={() => {
                      setType(value);
                      setPicker(false);
                    }}
                  >
                    <Text style={s.inputText}>{value}</Text>
                    {value === type && (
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
  stats: { flexDirection: 'row', gap: 8 },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 12,
    paddingHorizontal: 4,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#d3dbea',
    borderRadius: 9,
  },
  statValue: { fontSize: 20, fontWeight: '700', color: '#0754d5' },
  statLabel: { fontSize: 11, color: '#5c6880', textAlign: 'center' },
  membership: { gap: 10, marginTop: 4 },
  memberStatus: { fontSize: 14, fontWeight: '600' },
  secondary: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#e7efff',
  },
  secondaryText: { color: '#0754d5', fontSize: 14, fontWeight: '600' },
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
