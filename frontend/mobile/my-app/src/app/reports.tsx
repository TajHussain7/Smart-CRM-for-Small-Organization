import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { overview } from '@/api/workspace';
import { Text } from '@/components/responsive-text';
import { useLive } from '@/components/live-data';
import { WorkspacePage, ui } from '@/components/workspace-ui';
import BarberReports from '@/components/barber-reports';

export default function Reports() {
  const [section, setSection] = useState('School');
  const { data, feedback, control, refresh } = useLive(overview);
  return (
    <WorkspacePage title="Workspace Reports" control={control}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {['School', 'Gym', 'Barber'].map((label) => (
          <Pressable
            key={label}
            accessibilityRole="tab"
            accessibilityState={{ selected: section === label }}
            style={[
              ui.input,
              {
                flex: 1,
                backgroundColor: section === label ? '#e1ecff' : 'white',
              },
            ]}
            onPress={() => {
              setSection(label);
              void refresh();
            }}
          >
            <Text>{label}</Text>
          </Pressable>
        ))}
      </View>
      {feedback}
      {data && section === 'School' && (
        <>
          <View style={ui.card}>
            <Text style={ui.title}>School Fees</Text>
            <Text>Students: {data.students.length}</Text>
            <Text>
              Collected this month: Rs. {data.summary.fees.monthlyCollection}
            </Text>
            <Text>
              Outstanding: Rs.{' '}
              {data.bills.reduce(
                (sum, b) => sum + b.amountDue - b.amountPaid,
                0,
              )}
            </Text>
          </View>
          <View style={ui.card}>
            <Text style={ui.title}>Invoices · {data.bills.length}</Text>
            {data.bills.map((i) => (
              <Text key={i._id}>
                {i.invoiceNumber} · {i.studentId?.name} · {i.status} · Rs.{' '}
                {i.amountPaid} / {i.amountDue}
              </Text>
            ))}
          </View>
          <View style={ui.card}>
            <Text style={ui.title}>Payments · {data.received.length}</Text>
            {data.received.map((p) => (
              <Text key={p._id}>
                {new Date(p.paidAt).toLocaleDateString()} · {p.method} · Rs.{' '}
                {p.amount}
              </Text>
            ))}
          </View>
        </>
      )}
      {data && section === 'Gym' && (
        <View style={ui.card}>
          <Text style={ui.title}>
            Training sessions · {data.training.length}
          </Text>
          {data.training.map((s) => (
            <Text key={s._id}>
              {new Date(s.scheduledAt).toLocaleString()} · {s.studentId?.name} ·{' '}
              {s.staffName} · {s.notes} · {s.status}
            </Text>
          ))}
        </View>
      )}
      {data && section === 'Barber' && (
        <BarberReports items={data.appointments} />
      )}
    </WorkspacePage>
  );
}
