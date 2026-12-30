import { PdfButton } from '../api-actions';
import { TopBar } from '../mobile-ui';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { studentGrades } from '@/api/students';
import { Text, TextInput } from '../responsive-text';
import { Select, ui } from '../workspace-ui';
import { fees, save } from '@/api/workspace';
import { useLive } from '../live-data';
import { SchoolBottomNav } from './school-navigation';

export default function FeeManagementScreen() {
  const { data, submit, feedback, control, saving, loading, error } =
    useLive(fees);
  const students = (data?.students ?? []).map((s) => ({
    ...s,
    id: s.studentId,
    status: s.feeStatus,
  }));
  const invoices = (data?.bills ?? []).map((i) => ({
    id: i._id,
    number: i.invoiceNumber,
    studentId: i.studentId?._id,
    student: i.studentId?.name,
    amount: i.amountDue,
    balance: i.amountDue - i.amountPaid,
    due: new Date(i.dueDate).toLocaleDateString(),
    status: i.status,
  }));
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [studentId, setStudent] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [payMethod, setPayMethod] = useState<
    'CASH' | 'CARD' | 'JAZZCASH' | 'EASYPAISA'
  >('CASH');
  const [amount, setAmount] = useState('');
  const [payNotice, setPayNotice] = useState('');

  const matching = students.filter(
    (s) =>
      (!grade || s.grade === grade) &&
      (!section || s.section === section) &&
      (!studentId || s.id === studentId),
  );
  const visible = invoices.filter((i) =>
    matching.some((s) => s._id === i.studentId),
  );
  const pendingInvoices = visible.filter((i) => i.balance > 0);

  return (
    <View style={{ flex: 1 }}>
      <TopBar
        title="Fee Management"
        refresh={control.props.onRefresh}
        busy={loading || saving}
      />
      <ScrollView refreshControl={control} contentContainerStyle={ui.content}>
        {feedback}
        <Text style={ui.note}>
          Manage student fees by class, section, and pending student invoice.
        </Text>
        <Select
          label="Class"
          value={grade}
          options={[
            { value: '', label: 'All classes' },
            ...studentGrades.map((value) => ({ value, label: value })),
          ]}
          onChange={(value) => {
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
          onChange={(value) => {
            setSection(value);
            setStudent('');
            setSelectedInvoiceId('');
          }}
        />
        <Select
          label="Student"
          value={studentId}
          options={[
            { value: '', label: 'All students' },
            ...students
              .filter(
                (s) =>
                  (!grade || s.grade === grade) &&
                  (!section || s.section === section),
              )
              .map((s) => ({
                value: s.id,
                label: `${s.name} · ${s.id} (${s.status})`,
              })),
          ]}
          onChange={(value) => {
            setStudent(value);
            setSelectedInvoiceId('');
          }}
        />
        <Pressable
          style={ui.button}
          onPress={() => router.push('/create-fee-invoice')}
        >
          <Text style={ui.white}>Create Fee Invoice</Text>
        </Pressable>

        <Text style={ui.title}>Record Student Fee Payment</Text>
        <View style={ui.card}>
          <Select
            label="Pending Invoice"
            value={selectedInvoiceId}
            options={pendingInvoices.map((i) => ({
              value: i.id,
              label: `${i.number} · ${i.student} · Rs. ${i.balance}`,
            }))}
            onChange={(id) => {
              setSelectedInvoiceId(id);
              const bill = pendingInvoices.find((i) => i.id === id);
              setAmount(bill ? String(bill.balance) : '');
            }}
          />
          <TextInput
            style={ui.input}
            accessibilityLabel="Payment amount"
            placeholder="Payment amount (Rs.)"
            value={selectedInvoiceId ? amount : ''}
            editable={!!selectedInvoiceId}
            keyboardType="decimal-pad"
            onChangeText={setAmount}
          />
          <Select
            label="Payment Method"
            value={payMethod}
            options={[
              { value: 'CASH', label: 'Cash' },
              { value: 'CARD', label: 'Debit / Credit Card' },
              { value: 'JAZZCASH', label: 'JazzCash' },
              { value: 'EASYPAISA', label: 'Easypaisa' },
            ]}
            onChange={(value) =>
              setPayMethod(value as 'CASH' | 'CARD' | 'JAZZCASH' | 'EASYPAISA')
            }
          />
          <Pressable
            style={ui.button}
            disabled={loading || saving || !!error}
            onPress={async () => {
              const invoice = pendingInvoices.find(
                (i) => i.id === selectedInvoiceId,
              );
              if (!invoice) {
                setPayNotice('Select a pending invoice first.');
                return;
              }
              if (
                !/^\d+(\.\d{1,2})?$/.test(amount) ||
                Number(amount) <= 0 ||
                Number(amount) > invoice.balance
              ) {
                setPayNotice(
                  'Enter a positive amount up to the outstanding balance.',
                );
                return;
              }
              setPayNotice('');
              const ok = await submit(
                () =>
                  save('/school/invoices/pay', {
                    invoiceId: invoice.id,
                    amount: Number(amount),
                    method: payMethod,
                  }),
                'Payment recorded.',
              );
              if (ok) setSelectedInvoiceId('');
            }}
          >
            <Text style={ui.white}>Record Payment</Text>
          </Pressable>
          {!!payNotice && <Text style={ui.note}>{payNotice}</Text>}
        </View>

        <Text style={ui.title}>Student Fee Status</Text>
        {matching.map((s) => (
          <Pressable
            key={s.id}
            style={ui.card}
            onPress={() =>
              router.push({ pathname: '/student/[id]', params: { id: s._id } })
            }
          >
            <Text>
              {s.name} · {s.id}
            </Text>
            <Text style={ui.note}>
              Class {s.grade}-{s.section} · {s.status}
            </Text>
          </Pressable>
        ))}
        {!matching.length && <Text>No students in this class/section.</Text>}

        <Text style={ui.title}>Generated Invoices</Text>
        {visible.map((i) => (
          <View key={i.id} style={ui.card}>
            <Text>
              {i.student} · Rs. {i.amount}
            </Text>
            <Text style={ui.note}>
              {i.number} · Due {i.due} · {i.status || 'PENDING'}
            </Text>
            <Text>Balance: Rs. {i.balance}</Text>
            <PdfButton id={i.id} />
          </View>
        ))}
        {!visible.length && (
          <Text style={ui.note}>
            No invoices for the selected class/section/student.
          </Text>
        )}
      </ScrollView>
      <SchoolBottomNav />
    </View>
  );
}
