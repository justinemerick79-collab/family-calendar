import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import type { Backend } from './backend';
import { FamilyCalendar } from './FamilyCalendar';
import { auth } from './firebase';
import { live } from './live';
import { useAutoUpdate } from './useAutoUpdate';

const wantsDemo = import.meta.env.DEV && new URLSearchParams(location.search).has('demo');

export function App() {
  useAutoUpdate();
  const [demo, setDemo] = useState<Backend | null>(null);
  useEffect(() => {
    if (wantsDemo) void import('./demo').then((m) => setDemo(m.demo));
  }, []);
  if (wantsDemo) return demo && <FamilyCalendar backend={demo} />;
  return <SignedIn />;
}

function SignedIn() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [error, setError] = useState('');
  useEffect(() => onAuthStateChanged(auth, setUser), []);

  if (user === undefined) return <p className="signin">Loading…</p>;
  if (user) return <FamilyCalendar key={user.uid} backend={live} />;
  return (
    <main className="signin">
      <h1>Family Calendar</h1>
      <button
        className="primary"
        onClick={() => {
          setError('');
          signInWithPopup(auth, new GoogleAuthProvider()).catch((e: Error) => setError(e.message));
        }}
      >
        Sign in with Google
      </button>
      <p role="alert">{error}</p>
    </main>
  );
}
