import { Ionicons } from '@expo/vector-icons';
import { u, blue } from '../mobile-ui';
import {
  createTeacher,
  updateTeacher,
  getTeacher,
  type TeacherRecord,
} from '@/api/teachers';
import { Text, TextInput } from '@/components/responsive-text';
import { useWorkspace } from '@/components/workspace-store';
import { useState } from 'react';
import { router } from 'expo-router';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { addTeacher } from './teachers-store';

const DOMAIN_SUFFIXES = new Set([
  'school',
  'schools',
  'college',
  'academy',
  'institute',
  'university',
]);

function slugifySchoolDomain(schoolName: string) {
  const words = schoolName.toLowerCase().match(/[a-z0-9]+/g) || [];
  if (!words.length) return 'school.edu.pk';
  const full = words.join('');
  if (full.length <= 12 && words.length < 3) return `${full}.edu.pk`;
  const meaningful =
    words.length > 1 && DOMAIN_SUFFIXES.has(words[words.length - 1])
      ? words.slice(0, -1)
      : words;
  const slug =
    meaningful.length > 1
      ? meaningful.map((word) => word[0]).join('')
      : meaningful[0];
  return `${slug || full}.edu.pk`;
}

function buildTeacherEmail(teacherName: string, schoolName: string) {
  const localPart = teacherName
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]+/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');
  if (!localPart) return '';
  return `${localPart}@${slugifySchoolDomain(schoolName)}`;
}

export default function AddTeacherButton({
  teacher,
  onSaved,
  compact,
}: {
  compact?: boolean;
  teacher?: TeacherRecord;
  onSaved?: (teacher: TeacherRecord) => void;
}) {
  const workspace = useWorkspace();
  const schoolName = workspace.name || 'school';
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailManuallyEdited, setEmailManuallyEdited] = useState(
    Boolean(teacher),
  );
  const [subject, setSubject] = useState('');
  const [error, setError] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  async function openForm() {
    setError('');
    setSaving(true);
    try {
      const record = teacher ? await getTeacher(teacher._id) : null;
      setName(record?.name || '');
      setEmail(record?.email || '');
      setEmailManuallyEdited(Boolean(record));
      setSubject(record?.subject || '');
      setPhone(record?.phone || '');
      setOpen(true);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to load teacher.',
      );
    } finally {
      setSaving(false);
    }
  }
  function handleNameChange(value: string) {
    setName(value);
    if (!teacher && !emailManuallyEdited) {
      setEmail(buildTeacherEmail(value, schoolName));
    }
  }
  function handleEmailChange(value: string) {
    setEmail(value);
    if (!teacher) {
      setEmailManuallyEdited(value.trim().length > 0);
    }
  }
  async function save() {
    if (saving) return;
    if (
      name.trim().length < 2 ||
      !subject.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      setError('Enter a name (2+ characters), subject and valid email.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const input = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        subject: subject.trim(),
        phone: phone.trim(),
      };
      const record = teacher
        ? await updateTeacher(teacher._id, input)
        : await createTeacher(input);
      addTeacher(record);
      setOpen(false);
      onSaved?.(record);
      if (!teacher && !onSaved)
        router.push({
          pathname: '/teacher-timetable',
          params: { teacherId: record._id },
        });
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save teacher.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        style={
          compact
            ? [
                u.action,
                {
                  backgroundColor: '#e4eeff',
                  borderColor: '#c5d9fb',
                  borderWidth: 1,
                },
              ]
            : s.button
        }
        disabled={saving}
        onPress={openForm}
      >
        {compact && <Ionicons name="school-outline" size={19} color={blue} />}
        <Text style={compact ? [u.actionText, { color: blue }] : s.buttonText}>
          {teacher ? 'Edit Teacher' : 'Add Teacher'}
        </Text>
      </Pressable>
      {!!error && !open && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <KeyboardAvoidingView
          style={s.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={s.dialog} accessibilityViewIsModal>
            <View style={s.row}>
              <Text style={s.title}>
                {teacher ? 'Edit Teacher' : 'Add Teacher'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() => setOpen(false)}
                style={s.close}
              >
                <Ionicons name="close" size={22} color="#132c50" />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={s.note}>
                Save teacher information, then schedule their weekly timetable.
              </Text>
              <Text style={s.label}>
                Full name<Text style={s.req}> *</Text>
              </Text>
              <TextInput
                accessibilityLabel="Teacher full name"
                style={s.input}
                value={name}
                onChangeText={handleNameChange}
                maxLength={100}
              />
              <Text style={s.label}>
                Email<Text style={s.req}> *</Text>
              </Text>
              <TextInput
                accessibilityLabel="Teacher email"
                style={s.input}
                value={email}
                onChangeText={handleEmailChange}
                keyboardType="email-address"
                autoCapitalize="none"
                maxLength={100}
                placeholder={`name@${slugifySchoolDomain(schoolName)}`}
              />
              <Text style={s.label}>
                Subject / Speciality<Text style={s.req}> *</Text>
              </Text>
              <TextInput
                accessibilityLabel="Teacher subject"
                style={s.input}
                value={subject}
                onChangeText={setSubject}
                maxLength={100}
              />
              <Text style={s.label}>Phone (Optional)</Text>
              <TextInput
                accessibilityLabel="Teacher phone"
                style={s.input}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                maxLength={30}
              />
              {!!error && (
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                style={s.button}
                disabled={saving}
                onPress={save}
              >
                <Text style={s.buttonText}>
                  {saving
                    ? 'Saving...'
                    : teacher
                      ? 'Save Teacher'
                      : 'Add Teacher & Open Timetable'}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}
const s = StyleSheet.create({
  req: { color: '#dc2626', fontWeight: '700' },
  button: {
    backgroundColor: '#0754d5',
    padding: 15,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  buttonText: { color: 'white', fontSize: 14, fontWeight: '600' },
  overlay: {
    flex: 1,
    backgroundColor: '#12213a66',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    backgroundColor: 'white',
    padding: 22,
    borderRadius: 14,
    width: '100%',
    maxWidth: 450,
    maxHeight: '85%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 21, color: '#253246' },
  close: { padding: 12 },
  note: { color: '#758197', fontSize: 13, lineHeight: 20, marginVertical: 16 },
  label: { color: '#59677e', fontSize: 12, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#cdd6e6',
    borderRadius: 8,
    padding: 12,
    minHeight: 46,
    marginBottom: 16,
    color: '#273447',
  },
  error: { color: '#ba3442', marginBottom: 14 },
});
