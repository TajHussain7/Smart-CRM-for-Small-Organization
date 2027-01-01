import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { createGymMember, listStudents, type GymPlan } from '@/api/students';
import { save } from '@/api/workspace';
import { members } from '@/app/gym-members';
import { Calendar } from '@/components/date-picker';
import { useLive } from '@/components/live-data';
import { Search, blue, ink, u } from '@/components/mobile-ui';
import { Text } from '@/components/responsive-text';
import { TimeField, validTime } from '@/components/time-field';
import { Select, WorkspacePage, ui } from '@/components/workspace-ui';
import { GymTabs } from './gym-tabs';
import { gymPlans } from './plans';
import { SessionTicket, type Ticket } from './session-ticket';

// Keep trainers and session types in step with the web app:
// web/project/src/gym/TrainingSessions.jsx
const trainers = [
  { id: 'trainer-1', name: 'Zubair Butt', initials: 'ZB', role: 'Head Fitness Trainer' },
  { id: 'trainer-2', name: 'Ayesha Tariq', initials: 'AT', role: 'Aerobics & Strength Coach' },
];
const types = ['Strength Training', 'Personal Training', 'Cardio & HIIT', 'Flexibility & Yoga'];
const PAGE = 5;

async function load() {
  const [students, memberships] = await Promise.all([listStudents(), members()]);
  return { students, memberships };
}

export function BookSessionScreen() {
  const { data, control, feedback, submit, saving, loading } = useLive(load);
  const [studentId, setStudentId] = useState('');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [plan, setPlan] = useState<GymPlan>('STANDARD');
  const [date, setDate] = useState<Date | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [time, setTime] = useState('10:00');
  const [trainerId, setTrainerId] = useState(trainers[0].id);
  const [type, setType] = useState(types[0]);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState<Ticket | null>(null);
  // Messages appear beside the button that caused them.
  const [enrolling, setEnrolling] = useState(false);

  const student = data?.students.find((item) => item._id === studentId);
  const membership = data?.memberships.find((m) => m.studentId?._id === studentId);
  const active = !!membership && membership.status !== 'Expired';
  const trainer = trainers.find((item) => item.id === trainerId) ?? trainers[0];
  const term = query.trim().toLowerCase();
  const matches = (data?.students ?? []).filter((item) =>
    [item.name, item.studentId, item.guardianPhone].join(' ').toLowerCase().includes(term),
  );
  const clock = validTime(time)
    ? new Date('2000-01-01T' + time + ':00').toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Select time';

  function changed() {
    setTicket(null);
    setError('');
  }
  async function enroll() {
    if (!student) return;
    changed();
    setEnrolling(true);
    await submit(
      () =>
        createGymMember({
          studentId: student._id,
          plan,
          notes: 'Enrolled from Training Session booking',
        }),
      'Gym membership added. You can book the session now.',
    );
  }
  async function book() {
    changed();
    setEnrolling(false);
    if (!student) {
      setError('Please search and select a student from student records.');
      return;
    }
    if (!membership || !active) {
      setError('Only students with an active gym membership can be assigned a trainer.');
      return;
    }
    if (!date || !validTime(time)) {
      setError('Please choose a valid session date and time.');
      return;
    }
    const start = new Date(date.getTime());
    const [hours, minutes] = time.split(':').map(Number);
    start.setHours(hours, minutes);
    if (start <= new Date()) {
      setError('Choose a future session date and time.');
      return;
    }
    await submit(async () => {
      const created = await save<{ _id: string; scheduledAt: string }>('/school/gym/sessions', {
        studentId: student._id,
        staffName: trainer.name,
        scheduledAt: start.toISOString(),
        notes: `${type} session (${membership.plan} membership)`,
      });
      setTicket({
        id: created._id,
        amount: gymPlans.find((item) => item.value === membership.plan)?.price ?? 0,
        date: new Date(created.scheduledAt),
        student: student.name,
        studentCode: student.studentId,
      });
    }, 'Session booked.');
  }

  const summary = [
    ['Student', student ? `${student.name} (${student.studentId})` : 'Select a student'],
    [
      'Membership',
      active ? `${membership.plan} (Active)` : membership ? 'Expired' : 'Not enrolled',
    ],
    ['Trainer', trainer.name],
    ['Session', type],
    ['Date', date ? date.toDateString() : 'Select date'],
    ['Time', clock],
  ];

  return (
    <WorkspacePage title="Book Training Session" control={control}>
      <GymTabs
        current="book"
        note="Search for an enrolled student, verify their gym membership, and schedule a trainer."
      />
      <View style={s.banner}>
        <Image
          source={require('../../../assets/images/gym-training.jpg')}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityLabel="Gym training equipment"
        />
        <View style={s.shade}>
          <Text style={s.bannerNote}>TRAINING SESSIONS</Text>
          <Text style={s.bannerTitle}>Schedule Personal & Group Training</Text>
        </View>
      </View>

      <View style={ui.card}>
        <Text style={s.section}>SELECT STUDENT</Text>
        {student ? (
          <>
            <View style={[s.person, s.chosen]}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.name}>{student.name}</Text>
                <Text style={u.note}>
                  ID: {student.studentId} · Class {student.grade}-{student.section}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change student"
                hitSlop={10}
                onPress={() => {
                  changed();
                  setStudentId('');
                }}
              >
                <Text style={u.link}>Change</Text>
              </Pressable>
            </View>
            <Text style={{ color: active ? '#116544' : '#a33136', fontWeight: '600' }}>
              {active
                ? `Active (${membership.plan})`
                : membership
                  ? 'Membership Expired'
                  : 'No Gym Membership'}
            </Text>
            {!membership && (
              <>
                <Select
                  label="Gym membership plan"
                  value={plan}
                  options={gymPlans}
                  onChange={(value) => setPlan(value as GymPlan)}
                />
                <Pressable
                  accessibilityRole="button"
                  style={[ui.button, (saving || loading) && s.off]}
                  disabled={saving || loading}
                  onPress={enroll}
                >
                  <Text style={ui.white}>Enroll in Gym Membership</Text>
                </Pressable>
              </>
            )}
            {membership && !active && (
              <Pressable
                accessibilityRole="button"
                style={ui.button}
                onPress={() =>
                  router.push({ pathname: '/gym-renew/[id]', params: { id: membership._id } })
                }
              >
                <Text style={ui.white}>Renew membership</Text>
              </Pressable>
            )}
            {enrolling && feedback}
          </>
        ) : (
          <>
            <Search
              placeholder="Search name, ID or guardian phone"
              value={query}
              change={(text) => {
                setQuery(text);
                setLimit(PAGE);
              }}
            />
            {loading && !data && <Text style={u.note}>Loading students…</Text>}
            {data && !matches.length && <Text style={u.note}>No matching students found</Text>}
            {matches.slice(0, limit).map((item) => (
              <Pressable
                key={item._id}
                accessibilityRole="button"
                accessibilityLabel={`Select ${item.name}, ${item.studentId}`}
                style={s.person}
                onPress={() => {
                  Keyboard.dismiss();
                  changed();
                  setEnrolling(false);
                  setStudentId(item._id);
                  setQuery('');
                  setLimit(PAGE);
                }}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={s.name}>{item.name}</Text>
                  <Text style={u.note}>
                    {item.studentId} · Class {item.grade}-{item.section}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color={blue} />
              </Pressable>
            ))}
            {matches.length > limit && (
              <Pressable
                accessibilityRole="button"
                style={s.more}
                onPress={() => setLimit(limit + 10)}
              >
                <Text style={u.link}>Show more ({matches.length - limit})</Text>
              </Pressable>
            )}
          </>
        )}
      </View>

      <View style={ui.card}>
        <Text style={s.section}>DATE, TIME & CONTACT</Text>
        <View style={s.field}>
          <Text>Session Date</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={date ? 'Session date: ' + date.toDateString() : 'Select session date'}
            accessibilityState={{ expanded: calendarOpen }}
            style={s.date}
            onPress={() => {
              Keyboard.dismiss();
              setCalendarOpen((open) => !open);
            }}
          >
            <Text>{date ? date.toDateString() : 'Select date'}</Text>
            <Ionicons name="calendar-outline" size={21} color={blue} />
          </Pressable>
          {calendarOpen && (
            <Calendar
              futureOnly
              selected={date}
              onSelect={(day) => {
                changed();
                setDate(day);
                setCalendarOpen(false);
              }}
            />
          )}
        </View>
        <View style={s.field}>
          <Text>Session Time</Text>
          <TimeField
            label="Session time"
            value={time}
            onChange={(value) => {
              changed();
              setTime(value);
            }}
          />
        </View>
        <View style={s.field}>
          <Text>Guardian phone on file</Text>
          <View style={[s.date, { backgroundColor: '#f4f6fa' }]}>
            <Text style={u.note}>{student?.guardianPhone || 'Select a student'}</Text>
          </View>
        </View>
      </View>

      <View style={ui.card}>
        <Text style={s.section}>TRAINER & WORKOUT</Text>
        {student && data && !active && (
          <Text style={u.note}>
            Activate or renew a gym membership for {student.name} above before assigning a trainer.
          </Text>
        )}
        <Text>Select Trainer</Text>
        {trainers.map((item) => {
          const selected = item.id === trainerId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityLabel={`${item.name}, ${item.role}`}
              accessibilityState={{ checked: selected, disabled: !active }}
              disabled={!active}
              style={[s.person, selected && s.chosen, !active && s.off]}
              onPress={() => {
                changed();
                setTrainerId(item.id);
              }}
            >
              <View style={[s.avatar, selected && { backgroundColor: blue }]}>
                <Text style={{ color: selected ? 'white' : blue, fontWeight: '600' }}>
                  {item.initials}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.name}>{item.name}</Text>
                <Text style={u.note}>{item.role}</Text>
              </View>
              {selected && <Ionicons name="checkmark-circle" size={20} color={blue} />}
            </Pressable>
          );
        })}
        <Select
          label="Session Type"
          value={type}
          options={types.map((value) => ({ value, label: value }))}
          onChange={(value) => {
            changed();
            setType(value);
          }}
        />
      </View>

      <View style={ui.card}>
        <Text accessibilityRole="header" style={u.title}>Session Summary</Text>
        {summary.map(([label, value]) => (
          <View key={label} style={s.line}>
            <Text style={u.note}>{label}</Text>
            <Text style={s.lineValue}>{value}</Text>
          </View>
        ))}
      </View>

      {!!error && <Text accessibilityRole="alert" style={{ color: '#b42318' }}>{error}</Text>}
      {!enrolling && feedback}
      {ticket && <SessionTicket ticket={ticket} />}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: saving || loading || !active }}
        style={[ui.button, s.book, (saving || loading || !active) && s.off]}
        disabled={saving || loading || !active}
        onPress={book}
      >
        <Ionicons name="calendar-outline" size={19} color="white" />
        <Text style={[ui.white, { fontWeight: '600', fontSize: 16 }]}>
          {saving && !enrolling ? 'Booking…' : 'Book Session'}
        </Text>
      </Pressable>
    </WorkspacePage>
  );
}

const s = StyleSheet.create({
  banner: {
    height: 170,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#123b43',
  },
  shade: {
    flex: 1,
    justifyContent: 'flex-end',
    gap: 4,
    padding: 16,
    backgroundColor: '#0f172a73',
  },
  bannerNote: { color: '#e2e8f0', fontSize: 12, fontWeight: '600', letterSpacing: 1 },
  bannerTitle: { color: 'white', fontSize: 21, fontWeight: '600' },
  section: { fontSize: 13, fontWeight: '600', letterSpacing: 0.6, color: '#5c6880' },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d9e3f1',
    backgroundColor: 'white',
  },
  chosen: { borderColor: blue, backgroundColor: '#eaf2ff' },
  name: { color: ink, fontSize: 15, fontWeight: '600' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dfeaff',
  },
  field: { gap: 7 },
  date: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#d7e1ef',
    borderRadius: 12,
    backgroundColor: 'white',
  },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  lineValue: { flex: 1, textAlign: 'right', color: ink, fontWeight: '600' },
  more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  book: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  off: { opacity: 0.5 },
});
