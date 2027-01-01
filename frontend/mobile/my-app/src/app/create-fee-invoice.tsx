import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { save } from '@/api/workspace';
import { Text } from '@/components/responsive-text';
import { WorkspacePage, Select, ui } from '@/components/workspace-ui';

export default function CreateFeeInvoice() {
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function generate() {
    if (lock.current) return;
    if (
      !month ||
      !/^\d{4}$/.test(year) ||
      Number(year) < 2020 ||
      Number(year) > 2100
    ) {
      setMessage('Choose a month and a year from 2020 to 2100.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      const result = await save<{ created: number; skipped: number }>(
        '/school/invoices/generate',
        {
          month: Number(month),
          year: Number(year),
        },
      );
      setMessage(
        'Invoices created: ' +
          result.created +
          ' · Already invoiced: ' +
          result.skipped,
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Invoice generation failed.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <WorkspacePage title="Create Fee Invoices">
      <View style={ui.card}>
        <Text>
          Invoices are created automatically on the 1st of every month. Use this
          form for another month, or for students who do not have one yet.
        </Text>
        <Select
          required
          label="Month"
          value={month}
          onChange={setMonth}
          options={Array.from({ length: 12 }, (_, i) => ({
            value: String(i + 1),
            label: new Date(2025, i, 1).toLocaleDateString('en-US', {
              month: 'long',
            }),
          }))}
        />
        <Select
          required
          label="Year"
          value={year}
          onChange={setYear}
          options={Array.from({ length: 81 }, (_, index) => ({
            label: String(2020 + index),
            value: String(2020 + index),
          }))}
        />
        <Pressable style={ui.button} disabled={busy} onPress={generate}>
          <Text style={ui.white}>
            {busy ? 'Generating…' : 'Generate for all students'}
          </Text>
        </Pressable>
        <Text accessibilityLiveRegion="polite">{message}</Text>
        <Pressable onPress={() => router.replace('/fee-management')}>
          <Text>
            View invoices <Ionicons name="chevron-forward" size={16} />
          </Text>
        </Pressable>
      </View>
    </WorkspacePage>
  );
}
