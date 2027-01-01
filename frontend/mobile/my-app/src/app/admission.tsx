import { useLive } from '@/components/live-data';
import { subscription } from '@/api/subscription';
import { tuitionFor } from '@/components/school/tuition';
import { studentGrades, type GymPlan } from '@/api/students';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { Text, TextInput } from '@/components/responsive-text';
import { WorkspacePage, Select, ui } from '@/components/workspace-ui';
import {
  admitStudent,
  type Admission,
} from '@/components/school/admission-store';

const empty: Admission = {
  kinship: false,
  name: '',
  grade: '',
  section: '',
  guardian: '',
  email: '',
  phone: '',
};

const sections = [
  { value: 'A', label: 'Section A (Boys)' },
  { value: 'B', label: 'Section B (Girls)' },
];

export default function AdmissionPage() {
  const { data: access } = useLive(subscription);
  const [draft, setDraft] = useState<Admission>(empty);
  const fee = tuitionFor(draft.grade, draft.kinship);
  const [enrollGym, setEnrollGym] = useState(false);
  const [gymPlan, setGymPlan] = useState<GymPlan>('STANDARD');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  return (
    <WorkspacePage title="Student Admission">
      <Text style={ui.note}>
        Admit a student for School and Gym facilities.
      </Text>
      <View style={ui.card}>
        <View style={{ gap: 8 }}>
          <Text>
            Full Name
            <Text style={{ color: '#dc2626', fontWeight: '700' }}> *</Text>
          </Text>
          <TextInput
            accessibilityLabel="Full Name"
            style={ui.input}
            value={draft.name}
            onChangeText={(value) => setDraft({ ...draft, name: value })}
            placeholder="Full Name"
            autoCapitalize="words"
          />
        </View>
        <Select
          label="Class"
          required
          value={draft.grade}
          options={studentGrades.map((value) => ({ value, label: value }))}
          onChange={(grade) => setDraft({ ...draft, grade, customFee: undefined })}
        />
        <Select
          label="Section"
          required
          value={draft.section}
          options={sections}
          onChange={(section) => setDraft({ ...draft, section })}
        />
        <View style={{ gap: 8 }}>
          <Text>
            Parent / Guardian
            <Text style={{ color: '#dc2626', fontWeight: '700' }}> *</Text>
          </Text>
          <TextInput
            accessibilityLabel="Parent / Guardian"
            style={ui.input}
            value={draft.guardian}
            onChangeText={(value) => setDraft({ ...draft, guardian: value })}
            placeholder="Parent or Guardian Name"
            autoCapitalize="words"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text>
            Guardian Phone
            <Text style={{ color: '#dc2626', fontWeight: '700' }}> *</Text>
          </Text>
          <TextInput
            accessibilityLabel="Guardian Phone"
            style={ui.input}
            value={draft.phone}
            onChangeText={(value) => setDraft({ ...draft, phone: value })}
            placeholder="Guardian Phone"
            keyboardType="phone-pad"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text>Guardian Email</Text>
          <TextInput
            accessibilityLabel="Guardian Email"
            style={ui.input}
            value={draft.email}
            onChangeText={(value) => setDraft({ ...draft, email: value })}
            placeholder="guardian@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text>
            Monthly Tuition Fee
            <Text style={{ color: '#dc2626', fontWeight: '700' }}> *</Text>
          </Text>
          <TextInput
            accessibilityLabel="Monthly Tuition Fee"
            style={ui.input}
            keyboardType="decimal-pad"
            value={draft.customFee ?? (fee ? String(fee.monthlyFee) : '')}
            editable={!!fee}
            onChangeText={(customFee) => setDraft({ ...draft, customFee })}
            placeholder="Select a class to calculate fee"
          />
          {fee && (
            <Text style={ui.note}>
              {draft.customFee !== undefined && Number(draft.customFee) !== fee.monthlyFee
                ? `Custom monthly fee. Suggested fee: Rs. ${fee.monthlyFee.toLocaleString()}`
                : draft.kinship
                ? `Base: Rs. ${fee.tuition.toLocaleString()} · Discount (10%): -Rs. ${fee.discount.toLocaleString()} · Final: Rs. ${fee.monthlyFee.toLocaleString()}`
                : `Tuition: Rs. ${fee.tuition.toLocaleString()} · Admission: Rs. ${fee.admission.toLocaleString()} · Term: Rs. ${fee.term.toLocaleString()} · Annual package: Rs. ${fee.total.toLocaleString()}`}
            </Text>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text style={{ flex: 1 }}>Kinship / sibling discount (10% off)</Text>
            <Switch
              accessibilityLabel="Kinship / sibling discount"
              value={draft.kinship}
              onValueChange={(kinship) => setDraft({ ...draft, kinship, customFee: undefined })}
            />
          </View>
        </View>
        {access?.gym && <Pressable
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
        </Pressable>}
        {access?.gym && enrollGym && (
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
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: '#ba3442' }}>
          {error}
        </Text>
      )}
      <Pressable
        style={ui.button}
        disabled={saving}
        onPress={async () => {
          if (saving) return;
          setSaving(true);
          setError('');
          try {
            const student = await admitStudent({ ...draft, enrollGym: !!access?.gym && enrollGym, gymPlan });
            router.replace({
              pathname: '/student/[id]',
              params: { id: student._id },
            });
          } catch (error) {
            setError(
              error instanceof Error
                ? error.message
                : 'Unable to admit student.',
            );
          } finally {
            setSaving(false);
          }
        }}
      >
        <Text style={ui.white}>
          {saving ? 'Admitting...' : 'Admit Student'}
        </Text>
      </Pressable>
    </WorkspacePage>
  );
}
