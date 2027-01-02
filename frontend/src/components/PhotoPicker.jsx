import { useState } from 'react';
import exifr from 'exifr';
import { compressFile } from '../services/images.js';
import CameraCapture from './CameraCapture.jsx';
import { Alert } from './ui.jsx';

const MAX = 3;

export default function PhotoPicker({ photos, onChange, onPhotoLocation }) {
  const [error, setError] = useState('');
  const [gps, setGps] = useState(null);

  const choose = async (event) => {
    const files = [...event.target.files];
    event.target.value = '';
    setError('');
    if (photos.length + files.length > MAX) return setError(`You can add at most ${MAX} photographs.`);
    try {
      const added = [];
      for (const file of files) {
        added.push(await compressFile(file));
        // Read GPS from the original file: compression removes this metadata.
        if (onPhotoLocation) {
          const found = await exifr.gps(file).catch(() => null);
          if (found?.latitude != null) setGps(found);
        }
      }
      onChange([...photos, ...added]);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <CameraCapture disabled={photos.length >= MAX} onUse={(shot) => onChange([...photos, shot].slice(0, MAX))} />
      <label className="mb-3 block">
        <span className="mb-1 block text-sm font-bold">Choose from gallery (JPEG, PNG or WebP, up to 5 MB, {MAX} in total)</span>
        <input type="file" className="input" accept="image/jpeg,image/png,image/webp" multiple disabled={photos.length >= MAX} onChange={choose} />
      </label>
      {error && <Alert type="error">{error}</Alert>}
      {gps && onPhotoLocation && (
        <Alert>
          A photo contains a GPS location.{' '}
          <button type="button" className="btn-outline ml-2" onClick={() => { onPhotoLocation(gps.latitude, gps.longitude); setGps(null); }}>Use photo location</button>
        </Alert>
      )}
      <ul className="flex flex-wrap gap-3">
        {photos.map((src, i) => (
          <li key={i} className="w-32">
            <img src={src} alt={`Selected photograph ${i + 1}`} className="h-24 w-32 border border-line object-cover" />
            <button type="button" className="btn-outline mt-1 w-full" onClick={() => onChange(photos.filter((_, n) => n !== i))}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
