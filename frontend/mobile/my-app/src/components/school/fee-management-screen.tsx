import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { studentGrades } from '@/api/students';
import { Text } from '../responsive-text';
import { Select, ui } from '../workspace-ui';
import { useStudents } from './students-store';
import { useFeeInvoices, recordFeeInvoicePayment } from '../alerts-store';
import { SchoolBottomNav } from './school-navigation';

export default function FeeManagementScreen() {
  const students = useStudents();
  const invoices = useFeeInvoices();
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [studentId, setStudent] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'CARD'>('CASH');
  const [payNotice, setPayNotice] = useState('');

  const matching = students.filter(
    s => (!grade || s.grade === grade) && (!section || s.section === section) && (!studentId || s.id === studentId)
  );
  const visible = invoices.filter(i => matching.some(s => s.id === i.studentId));
  const pendingInvoices = visible.filter(i => i.status !== 'PAID');

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={ui.content}>
        <Text style={ui.note}>Manage student fees by class, section, and pending student invoice.</Text>
        <Select
          label="Class"
          value={grade}
          options={[
            { value: '', label: 'All classes' },
            ...studentGrades.map(value => ({ value, label: value })),
          ]}
          onChange={value => {
            setGrade(value);
            setStudent('');
            setSelectedInvoiceId('');
          }}
        />
        <Select
          label="Section"
          value={section}
          options={[
            { value: '', label: 'All sections' },
            { value: 'A', label: 'Section A' },
            { value: 'B', label: 'Section B' },
          ]}
          onChange={value => {
            setSection(value);
            setStudent('');
            setSelectedInvoiceId('');
          }}
        />
        <Select
          label="Pending Student"
          value={studentId}
          options={[
            { value: '', label: 'All students' },
            ...students
              .filter(s => (!grade || s.grade === grade) && (!section || s.section === section))
              .map(s => ({ value: s.id, label: `${s.name} · ${s.id} (${s.status})` })),
          ]}
          onChange={value => {
            setStudent(value);
            setSelectedInvoiceId('');
          }}
        />
        <Pressable style={ui.button} onPress={() => router.push('/create-fee-invoice')}>
          <Text style={ui.white}>Create Fee Invoice</Text>
        </Pressable>

        <Text style={ui.title}>Record Student Fee Payment</Text>
        <View style={ui.card}>
          <Select
            label="Pending Invoice"
            value={selectedInvoiceId}
            options={pendingInvoices.map(i => ({
              value: i.id,
              label: `${i.id} · ${i.student} · Rs. ${i.amount}`,
            }))}
            onChange={setSelectedInvoiceId}
          />
          <Select
            label="Payment Method"
            value={payMethod}
            options={[
              { value: 'CASH', label: 'Cash' },
              { value: 'CARD', label: 'Debit / Credit Card' },
            ]}
            onChange={value => setPayMethod(value as 'CASH' | 'CARD')}
          />
          <Pressable
            style={ui.button}
            onPress={() => {
              if (!selectedInvoiceId) {
                setPayNotice('Select a pending invoice first.');
                return;
              }
              recordFeeInvoicePayment(selectedInvoiceId, payMethod);
              setPayNotice(`Payment recorded via ${payMethod === 'CASH' ? 'Cash' : 'Debit / Credit Card'}.`);
              setSelectedInvoiceId('');
            }}
          >
            <Text style={ui.white}>Record Payment</Text>
          </Pressable>
          {!!payNotice && <Text style={ui.note}>{payNotice}</Text>}
        </View>

        <Text style={ui.title}>Student Fee Status</Text>
        {matching.map(s => (
          <Pressable
            key={s.id}
            style={ui.card}
            onPress={() => router.push({ pathname: '/student/[id]', params: { id: s.id } })}
          >
            <Text>{s.name} · {s.id}</Text>
            <Text style={ui.note}>Class {s.grade}-{s.section} · {s.status}</Text>
          </Pressable>
        ))}
        {!matching.length && <Text>No students in this class/section.</Text>}

        <Text style={ui.title}>Generated Invoices</Text>
        {visible.map(i => (
          <View key={i.id} style={ui.card}>
            <Text>{i.student} · Rs. {i.amount}</Text>
            <Text style={ui.note}>{i.id} · Due {i.due} · {i.status || 'PENDING'}</Text>
            <Text>Parent: {i.parent}</Text>
          </View>
        ))}
        {!visible.length && <Text style={ui.note}>No invoices for the selected class/section/student.</Text>}
      </ScrollView>
      <SchoolBottomNav />
    </View>
  );
}
