import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { toCsv, toHtml, type ReportRow } from '@/api/reports';
import { Text } from './responsive-text';
import { u, blue } from './mobile-ui';

export default function ReportExport({
  title,
  head,
  rows,
}: {
  title: string;
  head: string[];
  rows: ReportRow[];
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const fileName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.csv';
  // The byte order mark lets Excel read Urdu names correctly.
  const csv = () => '\ufeff' + toCsv(head, rows);

  async function share(format: 'csv' | 'pdf') {
    setBusy(true);
    setNotice('');
    try {
      if (Platform.OS === 'web') {
        if (format === 'pdf') {
          const Print = await import('expo-print');
          await Print.printAsync({ html: toHtml(title, head, rows) });
        } else {
          const url = URL.createObjectURL(new Blob([csv()], { type: 'text/csv' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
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
        uri = (await Print.printToFileAsync({ html: toHtml(title, head, rows) })).uri;
      } else {
        const { File, Paths } = await import('expo-file-system');
        const file = new File(Paths.cache, fileName);
        file.create({ overwrite: true });
        file.write(csv());
        uri = file.uri;
      }
      await Sharing.shareAsync(uri, {
        mimeType: format === 'pdf' ? 'application/pdf' : 'text/csv',
        dialogTitle: 'Export ' + title,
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
            onPress={() => share(format)}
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
