import { FilteredComplaints } from '../../components/ComplaintList.jsx';
import { Loadable, PageHeader } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function Complaints() {
  const state = useApi(() => api.listComplaints());
  return (
    <>
      <PageHeader title="Department complaints" crumbs={[['Dashboard', '/department']]} onRefresh={state.reload} />
      <Loadable state={state}>{(list) => <FilteredComplaints complaints={list} basePath="/department/complaints" />}</Loadable>
    </>
  );
}
