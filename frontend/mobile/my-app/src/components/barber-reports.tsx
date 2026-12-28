import { Text } from './responsive-text';
import { ui } from './workspace-ui';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import type { Booking } from '@/api/workspace';
export default function BarberReports({ items }: { items: Booking[] }) {
  const rows = [
    ['Date', 'Time', 'Client', 'Barber', 'Service', 'Status'],
    ...items.map((b) => [
      b.date,
      b.time,
      b.clientId?.name ?? '',
      b.barberId?.name ?? '',
      b.serviceId?.name ?? '',
      b.status,
    ]),
  ];
  function reportHtml() {
    return (
      '<h1>Barber appointments</h1><table>' +
      rows
        .map(
          (row) =>
            '<tr>' +
            row
              .map(
                (v) =>
                  '<td>' +
                  v
                    .replaceAll('&', '&amp;')
                    .replaceAll('<', '&lt;')
                    .replaceAll('>', '&gt;') +
                  '</td>',
              )
              .join('') +
            '</tr>',
        )
        .join('') +
      '</table>'
    );
  }
  function reportCsv() {
    return rows
      .map((row) =>
        row
          .map((v) => {
            const text = /^[=+@-]/.test(v.trimStart()) ? "'" + v : v;
            return '"' + text.replaceAll('"', '""') + '"';
          })
          .join(','),
      )
      .join('\r\n');
  }
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('');
  async function exportReport(format: 'csv' | 'pdf') {
    setBusy(true);
    setNotice('');
    try {
      if (Platform.OS === 'web') {
        if (format === 'pdf') {
          const Print = await import('expo-print');
          await Print.printAsync({ html: reportHtml() });
        } else {
          const url = URL.createObjectURL(
            new Blob([reportCsv()], { type: 'text/csv' }),
          );
          const a = document.createElement('a');
          a.href = url;
          a.download = 'barber-report.csv';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        return;
      }
      const Sharing = await import('expo-sharing');
      if (!(await Sharing.isAvailableAsync()))
        throw new Error('Sharing is unavailable on this device.');
      let uri: string;
      if (format === 'pdf') {
        const Print = await import('expo-print');
        uri = (await Print.printToFileAsync({ html: reportHtml() })).uri;
      } else {
        const { File, Paths } = await import('expo-file-system');
        const file = new File(Paths.cache, 'barber-report.csv');
        file.create({ overwrite: true });
        file.write(reportCsv());
        uri = file.uri;
      }
      await Sharing.shareAsync(uri, {
        mimeType: format === 'pdf' ? 'application/pdf' : 'text/csv',
        dialogTitle: 'Export Barber Report',
      });
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Unable to export report. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={ui.card}>
      <Text style={ui.title}>Barber appointments · {items.length}</Text>
      <Text>
        Completed: {items.filter((b) => b.status === 'COMPLETED').length}
      </Text>
      {(['csv', 'pdf'] as const).map((format) => (
        <Pressable
          key={format}
          disabled={busy}
          style={ui.input}
          onPress={() => exportReport(format)}
        >
          <Text>Export {format.toUpperCase()}</Text>
        </Pressable>
      ))}
      {!!notice && <Text>{notice}</Text>}
      {rows.slice(1).map((row, i) => (
        <Text key={items[i]._id}>{row.join(' · ')}</Text>
      ))}
    </View>
  );
}
