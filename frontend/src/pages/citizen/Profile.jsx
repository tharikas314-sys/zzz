import { useForm } from 'react-hook-form';
import { Field, Message, PageHeader, Section } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAction } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function Profile() {
  const { user, updateProfile, logout } = useAuth();
  const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { name: user.name, phone: user.phone } });
  const { busy, message, run } = useAction();

  return (
    <>
      <PageHeader title="Profile" crumbs={[['Dashboard', '/citizen']]} />
      <Section title="Your details">
        <form noValidate className="max-w-md" onSubmit={handleSubmit((v) => run(() => updateProfile(v), 'Profile saved.'))}>
          <Field label="Name" error={errors.name}>
            <input className="input" {...register('name', { validate: (v) => v.trim().length >= 2 || 'Enter your name.' })} />
          </Field>
          <Field label="Mobile number" error={errors.phone}>
            <input className="input" type="tel" maxLength={10} {...register('phone', { pattern: { value: /^\d{10}$/, message: 'Enter a 10-digit mobile number.' } })} />
          </Field>
          <Field label="Email" hint="Email cannot be changed"><input className="input bg-slate-100" value={user.email} readOnly /></Field>
          <Message message={message} />
          <button className="btn" disabled={busy}>Save</button>
        </form>
      </Section>
      <Section title="Demonstration tools">
        <p className="mb-2 text-sm text-muted">Puts all sample data back to the beginning. Accounts you created are removed.</p>
        <button type="button" className="btn-outline" onClick={async () => { await api.resetDemo(); logout(); }}>Reset demo data</button>
      </Section>
    </>
  );
}
