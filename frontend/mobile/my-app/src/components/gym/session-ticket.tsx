import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { displayDate } from '@/components/record-card';
import { Text } from '@/components/responsive-text';

export type Ticket = {
  id: string;
  amount: number;
  date: Date;
  student: string;
  studentCode: string;
};

// Same bars as the ticket in the web app: ui/ticket-confirmation-card.jsx
function bars(value: string) {
  const seed = [...value].reduce((hash, c) => ((hash << 5) - hash + c.charCodeAt(0)) | 0, 0);
  return Array.from({ length: 60 }, (_, i) => {
    const x = Math.sin(seed + i) * 10000;
    return x - Math.floor(x) > 0.7 ? 2.5 : 1.5;
  });
}

export function SessionTicket({ ticket }: { ticket: Ticket }) {
  const time = ticket.date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return (
    <View style={s.card} accessibilityLiveRegion="polite">
      <View style={s.head}>
        <Ionicons name="checkmark-circle" size={44} color="#16805a" />
        <Text style={s.title}>Thank you!</Text>
        <Text style={s.label}>Your ticket has been issued successfully</Text>
      </View>
      <View style={s.dash} />
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={s.label}>Ticket ID</Text>
          <Text style={s.value}>{ticket.id}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={s.label}>Amount</Text>
          <Text style={s.value}>Rs. {ticket.amount.toLocaleString('en-PK')}</Text>
        </View>
      </View>
      <View>
        <Text style={s.label}>Date & Time</Text>
        <Text style={s.value}>{displayDate(ticket.date)} • {time}</Text>
      </View>
      <View style={s.holder}>
        <Ionicons name="person-circle-outline" size={30} color="#0754d5" />
        <View style={{ flex: 1 }}>
          <Text style={s.value}>{ticket.student}</Text>
          <Text style={s.label}>{ticket.studentCode}</Text>
        </View>
      </View>
      <View style={s.dash} />
      <View style={s.barcode} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {bars(ticket.id).map((width, i) => (
          <View key={i} style={{ width, height: 50, backgroundColor: '#132c50' }} />
        ))}
      </View>
      <Text style={[s.label, { textAlign: 'center' }]}>{ticket.id}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    gap: 14,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#d3dbea',
    backgroundColor: 'white',
  },
  head: { alignItems: 'center', gap: 4 },
  title: { fontSize: 21, fontWeight: '700', color: '#132c50' },
  label: { fontSize: 13, color: '#5c6880' },
  value: { fontSize: 15, fontWeight: '600', color: '#132c50' },
  row: { flexDirection: 'row', gap: 12 },
  dash: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#b9c6da' },
  holder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#f4f8fe',
  },
  barcode: { flexDirection: 'row', justifyContent: 'center', gap: 1.5, overflow: 'hidden' },
});
