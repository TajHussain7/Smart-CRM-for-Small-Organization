import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { requestPdf } from '@/api/client';
import { save } from '@/api/workspace';
import { Text } from './responsive-text';
import { ui } from './workspace-ui';

export function Action({ label, run, disabled = false }: {
  label: string;
  run: () => Promise<void>;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        disabled={busy || disabled}
        style={{ minHeight: 44, justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}
        onPress={async () => {
          setError('');
          setBusy(true);
          try {
            await run();
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Request failed.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <Text style={{ color: '#0755d7', fontWeight: '600' }}>
          {busy ? 'Please wait…' : label}
        </Text>
      </Pressable>
      {!!error && <Text accessibilityRole="alert" style={{ color: '#a33136' }}>{error}</Text>}
    </View>
  );
}

export function PdfButton({ id, receipt = false }: { id: string; receipt?: boolean }) {
  const kind = receipt ? 'receipt' : 'invoice';
  async function download() {
    const path = receipt ? 'payments/' + id + '/receipt' : id + '/pdf';
    const bytes = await requestPdf('/school/invoices/' + path);
    const name = kind + '-' + id + '-' + Date.now() + '.pdf';
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      return;
    }
    const Sharing = await import('expo-sharing');
    if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing unavailable on this device.');
    const { File, Paths } = await import('expo-file-system');
    const file = new File(Paths.cache, name);
    file.create({ overwrite: true });
    try {
      file.write(new Uint8Array(bytes));
      await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    } finally {
      // Android recipients may open the shared URI after the chooser closes.
      setTimeout(() => {
        if (file.exists) file.delete();
      }, 300000);
    }
  }
  return <Action label={(Platform.OS === 'web' ? 'Download ' : 'Share ') + kind + ' PDF'} run={download} />;
}

export function Advice({ moduleName, status, stats }: {
  moduleName: string;
  status?: string;
  stats?: Record<string, number>;
}) {
  const [message, setMessage] = useState('');
  async function generate() {
    setMessage('');
    const result = status
      ? await save<{ recommendation: string; aiPowered: boolean }>('/ai/follow-up', {
          module: moduleName.toLowerCase(),
          customerName: 'this ' + (moduleName === 'Gym' ? 'member' : moduleName === 'School' ? 'student' : 'client'),
          status: status.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase()),
        })
      : await save<{ summary: string; aiPowered: boolean }>('/ai/summary', { moduleName, stats });
    const text = 'summary' in result ? result.summary : result.recommendation;
    setMessage((result.aiPowered ? 'AI suggestion: ' : 'Default suggestion: ') + text);
  }
  return (
    <View>
      <Action label={status ? 'Suggest follow-up' : 'Generate operations summary'} run={generate} />
      {!!message && <Text style={ui.note}>{message}</Text>}
    </View>
  );
}
