import { useState } from 'react';
import { FilteredComplaints } from '../../components/ComplaintList.jsx';
import { Loadable, PageHeader } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function MyComplaints() {
  const state = useApi(() => api.listComplaints());
  const [supported, setSupported] = useState(false);

  return (
    <>
      <PageHeader title="My complaints" crumbs={[['Dashboard', '/citizen']]} onRefresh={state.reload}>
        <button type="button" className={supported ? 'btn' : 'btn-outline'} aria-pressed={supported} onClick={() => setSupported(!supported)}>
          Show ones I support
        </button>
      </PageHeader>
      <Loadable state={state}>
        {(all) => <FilteredComplaints complaints={all.filter((c) => c.isOwner !== supported)} basePath="/citizen/complaints" />}
      </Loadable>
    </>
  );
}
