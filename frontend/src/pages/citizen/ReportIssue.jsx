import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import LocationPicker from '../../components/LocationPicker.jsx';
import PhotoPicker from '../../components/PhotoPicker.jsx';
import { Alert, Field, Message, PageHeader, Section } from '../../components/ui.jsx';
import { useAction, useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function ReportIssue() {
  const navigate = useNavigate();
  const categories = useApi(() => api.categories());
  const { register, handleSubmit, watch, formState: { errors } } = useForm({ defaultValues: { categoryId: '', description: '' } });
  const [location, setLocation] = useState({ lat: null, lng: null, accuracy: null, capturedAt: null, address: '' });
  const [images, setImages] = useState([]);
  const { busy, message, run } = useAction();
  const categoryId = watch('categoryId');

  const matches = useApi(
    () => (categoryId && location.lat != null ? api.nearbyComplaints({ lat: location.lat, lng: location.lng, categoryId }) : Promise.resolve([])),
    [categoryId, location.lat, location.lng],
  );

  const submit = (values) =>
    run(async () => {
      const { id } = await api.createComplaint({ ...values, ...location, address: location.address.trim() || 'Address not provided', images });
      navigate(`/citizen/complaints/${id}`, { state: { created: true } });
    });

  return (
    <>
      <PageHeader title="Report a civic issue" crumbs={[['Dashboard', '/citizen']]} />
      <form noValidate onSubmit={handleSubmit(submit)}>
        <Section title="1. What is the problem?">
          <Field label="Category" error={errors.categoryId}>
            <select className="input" {...register('categoryId', { required: 'Choose a category.' })}>
              <option value="">Select a category</option>
              {categories.data?.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select>
          </Field>
          <Field label="Description" error={errors.description}>
            <textarea className="input" rows={4} maxLength={1000} {...register('description', { validate: (v) => v.trim().length >= 10 || 'Write at least 10 characters.' })} />
          </Field>
        </Section>
        <Section title="2. Photographs">
          <PhotoPicker photos={images} onChange={setImages} onPhotoLocation={(lat, lng) => setLocation((l) => ({ ...l, lat, lng, accuracy: null, capturedAt: new Date().toISOString() }))} />
        </Section>
        <Section title="3. Location">
          <LocationPicker value={location} onChange={setLocation} />
        </Section>

        {matches.data?.length > 0 && (
          <Alert type="warning">
            <strong>Similar open complaints nearby.</strong> If one is the same problem, open it and choose "I am affected too".
            <ul>
              {matches.data.map((m) => (
                <li key={m.id}><Link className="inline-block py-2" to={`/citizen/complaints/${m.id}`}>{m.id}: {m.address} ({m.distance} m away)</Link></li>
              ))}
            </ul>
          </Alert>
        )}
        <Message message={message} />
        <button className="btn w-full sm:w-auto" disabled={busy}>{busy ? 'Submitting…' : 'Submit complaint'}</button>
      </form>
    </>
  );
}
