import {
  getTeachers,
  getSchedule,
  getScheduleByClass,
  createSchedule,
  deleteTeacher,
} from '@/api/teachers';
import { classLevels, studentGrades, studentClassLevel } from '@/api/students';
import { Select } from '@/components/workspace-ui';
import AccountButton from '@/components/account-button';
import {
  SchoolMenuButton,
  SchoolBottomNav,
} from '@/components/school/school-navigation';
import { Text, TextInput } from '@/components/responsive-text';
import { useRef, useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import AddTeacherButton from './add-teacher-button';
import {
  useTeachers,
  setTeachersFromAPI,
  setScheduleFromAPI,
  localDate,
  validDate,
  weekDates,
  timeLabel,
  minutes,
  lessonStatus,
} from './teachers-store';
const empty = {
  title: '',
  grade: '',
  section: 'A',
  start: '09:00',
  end: '10:00',
};
const days = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];
export default function TeacherTimetableScreen({
  teacherId,
}: {
  teacherId?: string;
}) {
  const { teachers, lessons } = useTeachers();
  const [selected, setSelected] = useState(teacherId || teachers[0]?.id || '');
  const [date, setDate] = useState(localDate());
  const [dateDraft, setDateDraft] = useState(date);
  const [now, setNow] = useState(() => new Date());
  const [modal, setModal] = useState<'teacher' | 'date' | 'schedule' | null>(
    null,
  );
  const [draft, setDraft] = useState(empty);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const currentLoad = useRef(0);
  const [classFilter, setClassFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('A');
  const [confirmDelete, setConfirmDelete] = useState(false);
  useFocusEffect(
    useCallback(() => {
      currentLoad.current = reload;
      let active = true;
      const isCurrent = () => active && currentLoad.current === reload;
      setLoading(true);
      setLoadError('');
      setTeachersFromAPI([]);
      setScheduleFromAPI([]);
      Promise.all([
        getTeachers(),
        classFilter
          ? getScheduleByClass(classFilter, sectionFilter)
          : getSchedule(),
      ])
        .then(([teachers, schedule]) => {
          if (!isCurrent()) return;
          setTeachersFromAPI(teachers);
          setScheduleFromAPI(schedule);
          setSelected((current) =>
            teachers.some((t) => t._id === current)
              ? current
              : teachers.some((t) => t._id === teacherId)
                ? teacherId!
                : teachers[0]?._id || '',
          );
        })
        .catch((error) => {
          if (isCurrent())
            setLoadError(error.message || 'Unable to load timetable.');
        })
        .finally(() => {
          if (isCurrent()) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [teacherId, reload, classFilter, sectionFilter]),
  );
  const dayOfWeek = days[new Date(`${date}T12:00:00`).getDay()];
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const teacher = teachers.find((item) => item.id === selected);
  const daily = lessons
    .filter(
      (item) =>
        !!teacher &&
        item.teacherId === selected &&
        item.dayOfWeek === dayOfWeek,
    )
    .sort((a, b) => a.start.localeCompare(b.start));
  const completed = daily.filter(
    (item) => lessonStatus(item, now, date) === 'Completed',
  ).length;
  const next = daily.find(
    (item) => lessonStatus(item, now, date) === 'Upcoming',
  );
  async function save() {
    if (saving) return;
    setError('');
    if (!teacher || !draft.title.trim()) {
      setError('Select a teacher and enter a subject.');
      return;
    }
    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.start) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.end) ||
      draft.start >= draft.end
    ) {
      setError('Use HH:MM; end time must be after start time.');
      return;
    }
    setSaving(true);
    try {
      await createSchedule({
        teacherId: teacher._id,
        subject: draft.title.trim(),
        classLevel: studentClassLevel(draft.grade),
        section: draft.section,
        dayOfWeek,
        startTime: draft.start,
        endTime: draft.end,
      });
      setModal(null);
      setNotice('Weekly class schedule saved.');
      setClassFilter('');
      setReload((value) => value + 1);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save schedule.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <SchoolMenuButton />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to School"
          style={s.iconButton}
          onPress={() => router.replace('/school-dashboard')}
        >
          <Ionicons name="arrow-back" color="#0754d5" size={23} />
        </Pressable>
        <Text style={s.headerTitle}>Teacher Timetable</Text>
        <AccountButton />
      </View>
      <ScrollView contentContainerStyle={s.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh"
          onPress={() => setReload((r) => r + 1)}
        >
          <Text style={s.caption}>↻ Refresh</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={s.teacher}
          onPress={() => setModal('teacher')}
        >
          <View style={{ flex: 1 }}>
            <Text style={s.label}>TEACHER</Text>
            <Text style={s.teacherName}>
              {teacher?.name || 'Select teacher'}
            </Text>
            <Text style={s.caption}>
              {teacher?.subject} {teacher ? `· ${teacher.id}` : ''}
            </Text>
          </View>
          <Ionicons name="chevron-down" color="#66758d" size={20} />
        </Pressable>
        <View style={s.actions}>
          <View style={{ flex: 1 }}>
            <AddTeacherButton
              onSaved={(record) => {
                setSelected(record._id);
                setReload((value) => value + 1);
              }}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={!teacher}
            style={[s.button, { flex: 1, opacity: teacher ? 1 : 0.5 }]}
            onPress={() => {
              setDraft(empty);
              setError('');
              setModal('schedule');
            }}
          >
            <Text style={s.buttonText}>＋ Schedule Class</Text>
          </Pressable>
        </View>
        {teacher && (
          <View style={s.actions}>
            <View style={{ flex: 1 }}>
              <AddTeacherButton
                teacher={teacher}
                onSaved={() => setReload((value) => value + 1)}
              />
            </View>
            <Pressable
              style={[s.button, { flex: 1 }]}
              disabled={saving}
              onPress={() => {
                setError('');
                setConfirmDelete(true);
              }}
            >
              <Text style={s.buttonText}>Delete Teacher</Text>
            </Pressable>
          </View>
        )}
        {confirmDelete && teacher && (
          <View>
            <Text style={s.caption}>
              Delete {teacher.name}? Existing schedule entries will remain
              without this teacher.
            </Text>
            <Pressable
              style={s.button}
              disabled={saving}
              onPress={async () => {
                setSaving(true);
                setError('');
                try {
                  await deleteTeacher(teacher._id);
                  setConfirmDelete(false);
                  setSelected('');
                  setNotice('Teacher deleted.');
                  setReload((value) => value + 1);
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : 'Unable to delete teacher.',
                  );
                } finally {
                  setSaving(false);
                }
              }}
            >
              <Text style={s.buttonText}>
                {saving ? 'Deleting...' : 'Confirm Delete'}
              </Text>
            </Pressable>
            <Pressable
              disabled={saving}
              onPress={() => setConfirmDelete(false)}
            >
              <Text style={s.caption}>Cancel</Text>
            </Pressable>
          </View>
        )}
        <Select
          label="Class filter"
          value={classFilter}
          options={[
            { value: '', label: 'All classes' },
            ...studentGrades.map((grade) => ({
              value: classLevels[grade],
              label: grade,
            })),
          ]}
          onChange={setClassFilter}
        />
        {!!classFilter && (
          <Select
            label="Section filter"
            value={sectionFilter}
            options={['A', 'B'].map((value) => ({ value, label: value }))}
            onChange={setSectionFilter}
          />
        )}
        {loading && (
          <Text style={s.caption}>Loading teachers and timetable...</Text>
        )}
        {!!loadError && (
          <View>
            <Text accessibilityRole="alert" style={s.error}>
              {loadError}
            </Text>
            <Pressable onPress={() => setReload((value) => value + 1)}>
              <Text style={s.caption}>Retry</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/')}>
              <Text style={s.caption}>Log in</Text>
            </Pressable>
          </View>
        )}
        {!!error && !modal && (
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
        )}
        {!loading && !loadError && !teachers.length && (
          <Text style={s.empty}>No teachers yet. Add your first teacher.</Text>
        )}
        <View style={s.monthRow}>
          <Text style={s.month}>
            {new Date(`${date}T12:00:00`)
              .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
              .toUpperCase()}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose timetable date"
            style={s.iconButton}
            onPress={() => {
              setDateDraft(date);
              setError('');
              setModal('date');
            }}
          >
            <Ionicons name="calendar-outline" size={22} color="#78869d" />
          </Pressable>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.week}
        >
          {weekDates(date).map((day) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={day}
              accessibilityState={{ selected: day === date }}
              key={day}
              style={[s.day, day === date && s.selectedDay]}
              onPress={() => {
                setDate(day);
                setNotice('');
              }}
            >
              <Text style={[s.weekday, day === date && s.white]}>
                {new Date(`${day}T12:00:00`)
                  .toLocaleDateString('en-US', { weekday: 'short' })
                  .toUpperCase()}
              </Text>
              <Text style={[s.dayNumber, day === date && s.white]}>
                {Number(day.slice(-2))}
              </Text>
              {day === date && <Text style={s.dot}>•</Text>}
            </Pressable>
          ))}
        </ScrollView>
        <View style={s.timeline}>
          {daily.map((item) => {
            const status = lessonStatus(item, now, date);
            return (
              <View
                key={item.id}
                style={[s.lesson, status === 'Completed' && s.completed]}
              >
                <View
                  style={[
                    s.marker,
                    {
                      backgroundColor:
                        status === 'Ongoing'
                          ? '#0754d5'
                          : status === 'Completed'
                            ? '#90deeb'
                            : '#c6cede',
                    },
                  ]}
                />
                <View style={s.lessonTop}>
                  <Text
                    style={[
                      s.time,
                      status === 'Ongoing' && {
                        color: '#0754d5',
                        backgroundColor: '#e6efff',
                      },
                    ]}
                  >
                    {timeLabel(item.start)} – {timeLabel(item.end)}
                  </Text>
                  <Text
                    style={[
                      s.badge,
                      status === 'Ongoing' && { color: '#0754d5' },
                      status === 'Completed' && {
                        color: '#5699a6',
                        backgroundColor: '#d9edf2',
                      },
                    ]}
                  >
                    {status}
                  </Text>
                </View>
                <Text
                  style={[
                    s.classTitle,
                    status === 'Completed' && { color: '#929baa' },
                  ]}
                >
                  {item.title}
                </Text>
                <View style={s.meta}>
                  <Text style={s.metaText}>
                    ♧ Grade{' '}
                    {studentGrades.find(
                      (grade) => classLevels[grade] === item.classLevel,
                    ) || item.grade}
                  </Text>
                  <Text style={s.metaText}>Section {item.section}</Text>
                </View>
              </View>
            );
          })}
          {!loading && !loadError && !daily.length && (
            <Text style={s.empty}>
              No classes scheduled for this teacher on this date.
            </Text>
          )}
        </View>
        <View style={s.load}>
          <Text style={s.loadTitle}>
            {date === localDate() ? 'Today’s' : 'Daily'} Load
          </Text>
          <Text style={s.loadCaption}>
            {daily.length} classes scheduled ·{' '}
            {Number(
              (
                daily.reduce(
                  (sum, item) => sum + minutes(item.end) - minutes(item.start),
                  0,
                ) / 60
              ).toFixed(2),
            )}{' '}
            hours total
          </Text>
          <View style={s.loadRow}>
            <View style={s.loadCard}>
              <Text style={s.loadLabel}>COMPLETED</Text>
              <Text style={s.loadValue}>
                {completed} / {daily.length}
              </Text>
            </View>
            <View style={[s.loadCard, { backgroundColor: '#0754d5' }]}>
              <Text style={s.loadLabel}>NEXT CLASS</Text>
              <Text style={s.loadValue}>
                {next
                  ? `${studentGrades.find((grade) => classLevels[grade] === next.classLevel) || next.grade} / ${next.section}`
                  : '—'}
              </Text>
            </View>
          </View>
        </View>
        {!!notice && (
          <Text accessibilityLiveRegion="polite" style={s.notice}>
            {notice}
          </Text>
        )}
        <Text style={s.caption}>
          Weekly timetable. Class times use the school’s local time.
        </Text>
      </ScrollView>
      <SchoolBottomNav active="Tasks" />
      <Modal
        visible={modal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setModal(null)}
      >
        <KeyboardAvoidingView
          style={s.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={s.dialog} accessibilityViewIsModal>
            <View style={s.monthRow}>
              <Text style={s.headerTitle}>
                {modal === 'teacher'
                  ? 'Select Teacher'
                  : modal === 'date'
                    ? 'Choose Date'
                    : 'Schedule Class'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={s.iconButton}
                onPress={() => setModal(null)}
              >
                <Ionicons name="close" size={24} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              {modal === 'teacher' ? (
                teachers.map((item) => (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: item.id === selected }}
                    style={s.teacherOption}
                    key={item.id}
                    onPress={() => {
                      setSelected(item.id);
                      setConfirmDelete(false);
                      setNotice('');
                      setModal(null);
                    }}
                  >
                    <Text style={s.teacherName}>{item.name}</Text>
                    <Text style={s.caption}>
                      {item.subject} · {item.email}
                    </Text>
                  </Pressable>
                ))
              ) : modal === 'date' ? (
                <>
                  <Text style={s.label}>Date (YYYY-MM-DD)</Text>
                  <TextInput
                    accessibilityLabel="Timetable date YYYY-MM-DD"
                    style={s.input}
                    value={dateDraft}
                    onChangeText={setDateDraft}
                    maxLength={10}
                    keyboardType="numbers-and-punctuation"
                  />
                  <Pressable
                    accessibilityRole="button"
                    style={s.button}
                    onPress={() => {
                      if (!validDate(dateDraft)) {
                        setError('Enter a valid date (YYYY-MM-DD).');
                        return;
                      }
                      setDate(dateDraft);
                      setNotice('');
                      setModal(null);
                    }}
                  >
                    <Text style={s.buttonText}>View Date</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={s.caption}>
                    {teacher?.name} · Repeats every {dayOfWeek.toLowerCase()}
                  </Text>
                  <Select
                    label="Grade"
                    value={draft.grade}
                    options={studentGrades.map((value) => ({
                      value,
                      label: value,
                    }))}
                    onChange={(grade) => setDraft({ ...draft, grade })}
                  />
                  <Select
                    label="Section"
                    value={draft.section}
                    options={[
                      { value: 'A', label: 'A' },
                      { value: 'B', label: 'B' },
                    ]}
                    onChange={(section) => setDraft({ ...draft, section })}
                  />
                  {(
                    [
                      ['title', 'Class title'],
                      ['start', 'Start time (HH:MM, 24-hour)'],
                      ['end', 'End time (HH:MM, 24-hour)'],
                    ] as const
                  ).map(([key, label]) => (
                    <View key={key}>
                      <Text style={s.label}>{label}</Text>
                      <TextInput
                        accessibilityLabel={label}
                        style={s.input}
                        value={draft[key]}
                        onChangeText={(value) =>
                          setDraft((previous) => ({
                            ...previous,
                            [key]: value,
                          }))
                        }
                        maxLength={key === 'start' || key === 'end' ? 5 : 100}
                      />
                    </View>
                  ))}
                  <Pressable
                    accessibilityRole="button"
                    style={s.button}
                    disabled={saving || loading || !teacher}
                    onPress={save}
                  >
                    <Text style={s.buttonText}>
                      {saving ? 'Saving...' : 'Schedule Class'}
                    </Text>
                  </Pressable>
                </>
              )}
              {!!error && (
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f7f9fc' },
  header: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderColor: '#d7dfed',
  },
  headerTitle: { fontSize: 19, fontWeight: '600', color: '#0754d5' },
  iconButton: {
    minWidth: 40,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#244b5a',
    marginLeft: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: 'white', fontSize: 11 },
  content: {
    padding: 16,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
    gap: 14,
  },
  teacher: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d3dbea',
  },
  label: { fontSize: 11, color: '#758197', marginTop: 10, marginBottom: 6 },
  teacherName: { fontSize: 15, color: '#34415a', fontWeight: '600' },
  caption: { fontSize: 11, color: '#8692a5', marginTop: 5, lineHeight: 17 },
  actions: { flexDirection: 'row', gap: 10 },
  button: {
    backgroundColor: '#0754d5',
    padding: 14,
    minHeight: 50,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  monthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  month: {
    fontSize: 11,
    fontWeight: '600',
    color: '#616d82',
    letterSpacing: 0.7,
  },
  week: {
    gap: 10,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderColor: '#d3dbea',
  },
  day: {
    minWidth: 54,
    height: 78,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#d3dbea',
    borderRadius: 11,
    padding: 10,
    alignItems: 'center',
    gap: 5,
  },
  selectedDay: {
    backgroundColor: '#0754d5',
    borderColor: '#0754d5',
    boxShadow: '0 4px 8px #0754d530',
  },
  weekday: { fontSize: 10, color: '#68778e' },
  dayNumber: { fontSize: 20, fontWeight: '600', color: '#34415a' },
  white: { color: 'white' },
  dot: { color: 'white', fontSize: 14, lineHeight: 10 },
  timeline: {
    borderLeftWidth: 2,
    borderColor: '#d3dbea',
    marginLeft: 5,
    paddingLeft: 21,
  },
  lesson: {
    position: 'relative',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#d3dbea',
    borderRadius: 12,
    padding: 15,
    marginBottom: 14,
  },
  completed: { backgroundColor: '#edf0f4' },
  marker: {
    position: 'absolute',
    left: -29,
    top: 18,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#f7f9fc',
  },
  lessonTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    flexWrap: 'wrap',
  },
  time: {
    fontSize: 10,
    color: '#6f7a8c',
    fontWeight: '600',
    backgroundColor: '#eff2f6',
    padding: 3,
    borderRadius: 3,
  },
  badge: {
    fontSize: 9,
    color: '#70829c',
    backgroundColor: '#e6edfa',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: 'hidden',
  },
  classTitle: {
    fontSize: 20,
    color: '#242d3a',
    marginTop: 12,
    marginBottom: 18,
  },
  meta: {
    borderTopWidth: 1,
    borderColor: '#d9e0ec',
    paddingTop: 13,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaText: { fontSize: 12, color: '#7a869a' },
  empty: { color: '#7a869a', padding: 20, lineHeight: 22 },
  load: { backgroundColor: '#2c3336', padding: 22, borderRadius: 16 },
  loadTitle: { color: 'white', fontSize: 20 },
  loadCaption: {
    color: '#adb7bd',
    fontSize: 12,
    marginTop: 8,
    marginBottom: 18,
  },
  loadRow: { flexDirection: 'row', gap: 12 },
  loadCard: {
    flex: 1,
    backgroundColor: '#41494c',
    borderRadius: 12,
    padding: 15,
  },
  loadLabel: { fontSize: 9, color: '#c9d1db' },
  loadValue: { fontSize: 22, color: 'white', marginTop: 5 },
  nav: {
    flexDirection: 'row',
    padding: 8,
    borderTopWidth: 1,
    borderColor: '#d9e0ec',
    gap: 14,
  },
  navButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    padding: 7,
  },
  activeNav: { backgroundColor: '#2865ee' },
  overlay: {
    flex: 1,
    padding: 20,
    backgroundColor: '#12213a66',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 450,
    maxHeight: '85%',
    padding: 20,
    borderRadius: 14,
    backgroundColor: 'white',
  },
  teacherOption: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: '#e4e9f1',
  },
  input: {
    borderWidth: 1,
    borderColor: '#cdd6e6',
    minHeight: 46,
    padding: 12,
    borderRadius: 8,
    marginBottom: 14,
    color: '#34415a',
  },
  error: { color: '#ba3442', marginTop: 12 },
  notice: {
    backgroundColor: '#e7f8ed',
    color: '#24633d',
    padding: 12,
    borderRadius: 8,
  },
});
