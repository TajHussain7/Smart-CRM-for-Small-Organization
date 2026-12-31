import StudentVisits from './StudentVisits'
import Alerts from '../dashboard/Alerts'
import { useWorkspace } from '../workspace-store'
import { SectionHeader, EmptyState } from '../components/WorkspaceUI'
import './barber.css'

export default function BarberApp({ page }) {
  const workspace = useWorkspace()
  if (!workspace.barber || (page !== 'dashboard' && page !== 'alerts' && !workspace.barberFeatures.includes('appointments'))) {
    return (
      <div className="ws-section">
        <SectionHeader title="Barber Management" />
        <EmptyState
          icon="scissors"
          title="Feature not enabled"
          description="Enable this Barber feature in workspace configuration to access it."
          action={<a className="g-button" href="#school-dashboard">Back to Overview</a>}
        />
      </div>
    )
  }

  if (page === 'alerts') return <Alerts module="barber" />
  return <StudentVisits />
}
