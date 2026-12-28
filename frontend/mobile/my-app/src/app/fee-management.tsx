import { SafeAreaView } from 'react-native-safe-area-context';
import FeeManagementScreen from '@/components/school/fee-management-screen';
import { u } from '@/components/mobile-ui';
export default function FeeManagementPage() {
  return (
    <SafeAreaView style={u.safe}>
      <FeeManagementScreen />
    </SafeAreaView>
  );
}
