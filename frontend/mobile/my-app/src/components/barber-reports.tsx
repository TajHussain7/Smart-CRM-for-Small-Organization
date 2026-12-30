import { Text } from './responsive-text';
import { u, blue } from './mobile-ui';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
type ReportRow = { title: string; when: string; detail: string; tag: string };
export default function BarberReports({ items, clients }: { items: ReportRow[]; clients: boolean }) {
  const rows = [
    ['Date and time', clients ? 'Client' : 'Student', clients ? 'Service and barber' : 'Barber', 'Status'],
    ...items.map(row => [row.when, row.title, row.detail, row.tag]),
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
    <View style={{ gap: 8 }}>
      <View style={u.row}>
        {(['csv', 'pdf'] as const).map((format) => (
          <Pressable
            accessibilityRole="button"
            key={format}
            disabled={busy}
            style={[u.filter, { justifyContent: 'center' }]}
            onPress={() => exportReport(format)}
          >
            <Ionicons name="download-outline" color={blue} size={18} />
            <Text style={u.link}>Export {format.toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>
      {!!notice && <Text accessibilityRole="alert">{notice}</Text>}
    </View>
  );
}
