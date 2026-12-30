import { studentGrades, classFeeStructure, type GymPlan } from '@/api/students';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Text, TextInput } from '@/components/responsive-text';
import { WorkspacePage, Select, ui } from '@/components/workspace-ui';
import { admitStudent, type Admission } from '@/components/school/admission-store';

const empty: Admission = {
  monthlyFee: '',
  name: '',
  grade: '',
  section: '',
  birthDate: '',
  gender: '',
  emergencyPhone: '',
  bloodGroup: '',
  guardian: '',
  email: '',
  phone: '',
  address: ''
};

const classes = studentGrades;
const sections = ['Section A (Boys)', 'Section B (Girls)'];
const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const genders = ['Male', 'Female', 'Other'];

export default function AdmissionPage() {
  const [draft, setDraft] = useState<Admission>(empty);
  const [kinship, setKinship] = useState(false);
  const [enrollGym, setEnrollGym] = useState(false);
  const [gymPlan, setGymPlan] = useState<GymPlan>('STANDARD');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const calcFee = (grade: string, hasKinship: boolean) => {
    const base = classFeeStructure[grade]?.tuition;
    if (base === undefined) return '';
    return String(hasKinship ? Math.round(base * 0.90) : base);
  };

  return (
    <WorkspacePage title="Student Admission">
      <Text style={ui.note}>Admit a student for School and Gym facilities. Student ID is auto-generated upon admission.</Text>
      <View style={ui.card}>
        <View style={{ gap: 8 }}>
          <Text>Full Name<Text style={{ color: '#dc2626', fontWeight: '700' }}> *</Text></Text>
          <TextInput
            accessibilityLabel="Full Name"
            style={ui.input}
            value={draft.name}
            onChangeText={value => setDraft({ ...draft, name: value })}
            placeholder="Full Name"
            autoCapitalize="words"
          />
        </View>
        <Select
          label="Class"
          required
          value={draft.grade}
          options={classes.map(value => ({ value, label: value }))}
          onChange={grade => {
            setDraft({ ...draft, grade, monthlyFee: calcFee(grade, kinship) });
          }}
        />
        <Select
          label="Section"
          required
          value={draft.section || ''}
          options={sections.map(value => ({ value, label: value }))}
          onChange={section => setDraft({ ...draft, section })}
        />
        <View style={{ gap: 8 }}>
          <Text>Date of Birth</Text>
          <TextInput
            accessibilityLabel="Date of Birth"
            style={ui.input}
            value={draft.birthDate}
            onChangeText={value => setDraft({ ...draft, birthDate: value })}
            placeholder="YYYY-MM-DD"
          />
        </View>
        <Select
          label="Gender"
          value={draft.gender}
          options={genders.map(value => ({ value, label: value }))}
          onChange={gender => setDraft({ ...draft, gender })}
        />
        <Select
          label="Blood Group"
          value={draft.bloodGroup}
          options={bloodGroups.map(value => ({ value, label: value }))}
          onChange={bloodGroup => setDraft({ ...draft, bloodGroup })}
        />
        <View style={{ gap: 8 }}>
          <Text>Parent / Guardian<Text style={{ color: '#dc2626', fontWeight: '700' }}> *</Text></Text>
          <TextInput
            accessibilityLabel="Parent / Guardian"
            style={ui.input}
            value={draft.guardian}
            onChangeText={value => setDraft({ ...draft, guardian: value })}
            placeholder="Parent or Guardian Name"
            autoCapitalize="words"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text>Guardian Phone<Text style={{ color: '#dc2626', fontWeight: '700' }}> *</Text></Text>
          <TextInput
            accessibilityLabel="Guardian Phone"
            style={ui.input}
            value={draft.phone}
            onChangeText={value => setDraft({ ...draft, phone: value })}
            placeholder="Guardian Phone"
            keyboardType="phone-pad"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text>Emergency Number</Text>
          <TextInput
            accessibilityLabel="Emergency Number"
            style={ui.input}
            value={draft.emergencyPhone}
            onChangeText={value => setDraft({ ...draft, emergencyPhone: value })}
            placeholder="Emergency Contact Number"
            keyboardType="phone-pad"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text>Guardian Email</Text>
          <TextInput
            accessibilityLabel="Guardian Email"
            style={ui.input}
            value={draft.email}
            onChangeText={value => setDraft({ ...draft, email: value })}
            placeholder="guardian@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text>Address</Text>
          <TextInput
            accessibilityLabel="Address"
            style={ui.input}
            value={draft.address}
            onChangeText={value => setDraft({ ...draft, address: value })}
            placeholder="Residential Address"
            autoCapitalize="words"
          />
        </View>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: kinship }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}
          onPress={() => {
            const next = !kinship;
            setKinship(next);
            setDraft({ ...draft, monthlyFee: calcFee(draft.grade, next) });
          }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 5,
              borderWidth: 2,
              borderColor: '#0754d5',
              backgroundColor: kinship ? '#0754d5' : 'white',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {kinship && <Text style={{ color: 'white', fontSize: 13, fontWeight: '700' }}>✓</Text>}
          </View>
          <Text>Kinship / Sibling Discount (10% off for year)</Text>
        </Pressable>
        <View style={{ gap: 8 }}>
          <Text>Monthly Tuition Fee (Fixed by Class)<Text style={{ color: '#dc2626', fontWeight: '700' }}> *</Text></Text>
          <TextInput
            accessibilityLabel="Monthly Tuition Fee"
            style={[ui.input, { backgroundColor: '#eef3fa', color: '#26354d' }]}
            value={draft.monthlyFee}
            editable={false}
            placeholder="Select a class to view fixed fee"
          />
          {!!draft.grade && !!classFeeStructure[draft.grade] && (
            <Text style={ui.note}>
              {kinship
                ? `Base Tuition: Rs. ${classFeeStructure[draft.grade].tuition.toLocaleString()} · Kinship (10% off): -Rs. ${Math.round(classFeeStructure[draft.grade].tuition * 0.10).toLocaleString()} · Final Tuition: Rs. ${Number(draft.monthlyFee || 0).toLocaleString()}`
                : `Tuition: Rs. ${classFeeStructure[draft.grade].tuition.toLocaleString()} · Admission: Rs. ${classFeeStructure[draft.grade].admission.toLocaleString()} · Term: Rs. ${classFeeStructure[draft.grade].term.toLocaleString()} · Total Package: Rs. ${classFeeStructure[draft.grade].total.toLocaleString()}`}
            </Text>
          )}
        </View>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: enrollGym }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}
          onPress={() => setEnrollGym(v => !v)}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 5,
              borderWidth: 2,
              borderColor: '#0754d5',
              backgroundColor: enrollGym ? '#0754d5' : 'white',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {enrollGym && <Text style={{ color: 'white', fontSize: 13, fontWeight: '700' }}>✓</Text>}
          </View>
          <Text>Enroll student in Gym Membership</Text>
        </Pressable>
        {enrollGym && (
          <Select
            label="Gym Membership Plan"
            required
            value={gymPlan}
            options={[
              { value: 'STANDARD', label: 'Standard — Rs. 5,000' },
              { value: 'PREMIUM', label: 'Premium — Rs. 8,000' },
              { value: 'ANNUAL', label: 'Annual Pass — Rs. 60,000' },
            ]}
            onChange={value => setGymPlan(value as GymPlan)}
          />
        )}
      </View>
      {!!error && <Text accessibilityRole="alert" style={{ color: '#ba3442' }}>{error}</Text>}
      <Pressable
        style={ui.button}
        disabled={saving}
        onPress={async () => {
          if (saving) return;
          setSaving(true); setError('');
          try {
            const student = await admitStudent({ ...draft, enrollGym, gymPlan });
            router.replace({ pathname: '/student/[id]', params: { id: student._id } });
          }
          catch (error) { setError(error instanceof Error ? error.message : 'Unable to admit student.'); }
          finally { setSaving(false); }
        }}
      >
        <Text style={ui.white}>{saving ? 'Admitting...' : 'Admit Student'}</Text>
      </Pressable>
    </WorkspacePage>
  );
}
