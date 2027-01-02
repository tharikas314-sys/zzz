import CivicMapPanel from '../../components/CivicMapPanel.jsx';
import { Loadable, PageHeader } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function PublicMap() {
  const state = useApi(() => api.publicComplaints());
  return (
    <>
      <PageHeader title="Public civic map" crumbs={[['Public dashboard', '/public']]} onRefresh={state.reload} />
      <Loadable state={state}>{(complaints) => <CivicMapPanel complaints={complaints} />}</Loadable>
    </>
  );
}
