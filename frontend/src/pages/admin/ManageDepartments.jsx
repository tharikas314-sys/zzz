import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Field, Loadable, Message, PageHeader, Section, Table } from '../../components/ui.jsx';
import { useAction, useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function ManageDepartments() {
  const state = useApi(() => api.departments());
  const [editing, setEditing] = useState(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ defaultValues: { name: '', email: '' } });
  const { busy, message, run } = useAction();

  const edit = (department) => {
    setEditing(department);
    reset(department ? { name: department.name, email: department.email } : { name: '', email: '' });
  };

  const save = async (values) => {
    if (await run(() => api.saveDepartment({ ...editing, ...values }), 'Department saved.')) edit(null);
  };

  return (
    <>
      <PageHeader title="Manage departments" crumbs={[['Overview', '/admin']]} onRefresh={state.reload} />
      <Section title={editing ? `Edit ${editing.name}` : 'Add a department'}>
        <form noValidate onSubmit={handleSubmit(save)} className="max-w-md">
          <Field label="Department name" error={errors.name}>
            <input className="input" {...register('name', { required: 'Enter a name.' })} />
          </Field>
          <Field label="Contact email" error={errors.email}>
            <input className="input" type="email" {...register('email', { required: 'Enter an email.', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email.' } })} />
          </Field>
          <Message message={message} />
          <div className="flex gap-2">
            <button className="btn" disabled={busy}>Save</button>
            {editing && <button type="button" className="btn-outline" onClick={() => edit(null)}>Cancel</button>}
          </div>
        </form>
      </Section>
      <Loadable state={state}>
        {(departments) => (
          <Table
            rows={departments}
            columns={[
              ['Name', (d) => d.name],
              ['Email', (d) => d.email],
              ['State', (d) => (d.active ? 'Active' : 'Inactive')],
              ['Actions', (d) => (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-outline" onClick={() => edit(d)}>Edit</button>
                  <button type="button" className="btn-outline" onClick={() => run(() => api.saveDepartment({ ...d, active: !d.active }), 'Department updated.')}>
                    {d.active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              )],
            ]}
          />
        )}
      </Loadable>
    </>
  );
}
