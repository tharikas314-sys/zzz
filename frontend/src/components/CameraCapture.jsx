import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { toJpeg } from '../services/images.js';
import { Alert } from './ui.jsx';

export default function CameraCapture({ onUse, disabled }) {
  const video = useRef(null);
  const [stream, setStream] = useState(null);
  const [shot, setShot] = useState(null);
  const [error, setError] = useState('');

  // Turn the camera off when it is closed or the page changes.
  useEffect(() => () => stream?.getTracks().forEach((track) => track.stop()), [stream]);

  // The video element is re-created after "Retake", so attach the stream again.
  useEffect(() => {
    if (stream && video.current) video.current.srcObject = stream;
  }, [stream, shot]);

  const open = async () => {
    setError('');
    setShot(null);
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }));
    } catch {
      setError('Camera unavailable or permission denied. Use "Choose from gallery" instead.');
    }
  };

  const capture = () => {
    const v = video.current;
    if (v.videoWidth) setShot(toJpeg(v, v.videoWidth, v.videoHeight));
  };

  const close = () => {
    setStream(null);
    setShot(null);
  };

  return (
    <div className="mb-3">
      {!stream && (
        <button type="button" className="btn-outline" onClick={open} disabled={disabled}>
          <Camera size={16} aria-hidden="true" /> Open camera
        </button>
      )}
      {error && <Alert type="warning">{error}</Alert>}
      {stream && (
        <div className="max-w-md">
          {shot ? <img src={shot} alt="Captured preview" className="w-full" /> : <video ref={video} autoPlay playsInline muted className="w-full bg-black" aria-label="Live camera preview" />}
          <div className="mt-2 flex flex-wrap gap-2">
            {shot ? (
              <>
                <button type="button" className="btn" onClick={() => { onUse(shot); close(); }}>Use photo</button>
                <button type="button" className="btn-outline" onClick={() => setShot(null)}>Retake</button>
              </>
            ) : (
              <button type="button" className="btn" onClick={capture}>Capture</button>
            )}
            <button type="button" className="btn-outline" onClick={close}>Close camera</button>
          </div>
        </div>
      )}
    </div>
  );
}
