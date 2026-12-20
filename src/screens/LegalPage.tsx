import { useState } from 'react';
import { Loader2, Check, AlertTriangle, ArrowLeft } from 'lucide-react';
import Logo from '@/components/Logo';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

export type LegalRoute = '/privacy' | '/terms' | '/delete-account' | '/guidelines' | '/contact' | '/about';

const PAGES: Record<LegalRoute, { title: string; body: JSX.Element }> = {
  '/privacy': {
    title: 'Privacy Policy',
    body: (
      <>
        <p>SnapManch respects your privacy. This page explains what we collect and why.</p>
        <h3>Photos</h3>
        <p>Photos you upload are stored in Supabase Storage and served over a secure link. Photos are compressed on your device before upload to save data and storage. You can delete any post, which removes its photo.</p>
        <h3>Microphone ("Speak" button)</h3>
        <p>The Speak (voice caption) feature uses your browser's speech recognition. Audio is processed by your browser/operating system speech service to convert speech to text; SnapManch does not record or store your audio. Speech recognition only runs while you have activated the mic and it shows "Listening…".</p>
        <h3>Data storage (Supabase)</h3>
        <p>Your account details, posts, comments, stories, family groups and community memberships are stored in a Supabase PostgreSQL database with row-level security, meaning only you (and, for family-only posts, your approved family members) can read your content.</p>
        <h3>Your choices</h3>
        <p>You can edit your profile, delete individual posts, or permanently delete your entire account and data from the Delete Account &amp; Data page.</p>
      </>
    ),
  },
  '/terms': {
    title: 'Terms of Service',
    body: (
      <>
        <p>By using SnapManch you agree to these terms.</p>
        <h3>1. Fair use</h3>
        <p>SnapManch is a community platform for sharing moments, helping neighbours, and building communities. Do not post illegal, hateful, violent, or sexually explicit content, and do not harass other users.</p>
        <h3>2. Your content</h3>
        <p>You keep ownership of the photos and text you post. You grant SnapManch permission to display them to the audiences you choose (public, community, or family-only).</p>
        <h3>3. Free service</h3>
        <p>SnapManch is free. We aim for reliability but provide the service "as is" without warranties. To keep the platform zero-burn we compress images and limit media types.</p>
        <h3>4. Accounts</h3>
        <p>You are responsible for keeping your login safe. You may delete your account at any time, which permanently removes your data.</p>
      </>
    ),
  },
  '/delete-account': {
    title: 'Delete Account & Data',
    body: (
      <>
        <p>Deleting your account permanently removes your profile, posts, stories, comments, family circles, communities and help requests. This cannot be undone.</p>
        <DeleteAccountBox />
      </>
    ),
  },
  '/guidelines': {
    title: 'Community Guidelines',
    body: (
      <>
        <p>SnapManch exists so families, friends and neighbourhoods can share and help each other. Keep it kind and safe:</p>
        <h3>Be respectful</h3>
        <p>No hate speech, bullying, threats, or targeted harassment. Debate ideas, never attack people.</p>
        <h3>Keep it real and legal</h3>
        <p>No impersonation, scams, illegal goods, violence, or sexually explicit content. Post only photos you have the right to share.</p>
        <h3>Protect privacy</h3>
        <p>Do not post other people's private information (addresses, phone numbers, documents) without their consent.</p>
        <h3>Use Local Help honestly</h3>
        <p>Help requests must be genuine. Blood Donor and Urgent requests should be accurate and kept up to date — mark them done when resolved.</p>
        <h3>Report problems</h3>
        <p>Use the Report action on any post or request. Reported content hidden after multiple reports is reviewed by moderators.</p>
      </>
    ),
  },
  '/contact': {
    title: 'Contact & Support',
    body: (
      <>
        <p>Need help with your account, a post, or a report? We're here.</p>
        <h3>Support</h3>
        <p>Email: <a className="text-teal-700 font-semibold underline" href="mailto:support@snapmanch.in">support@snapmanch.in</a></p>
        <h3>Response time</h3>
        <p>We usually reply within 2–3 business days. Reports about harmful content are reviewed faster.</p>
        <h3>In-app reporting</h3>
        <p>For content that breaks the guidelines, prefer the Report action directly on the post — it reaches moderators with the post attached.</p>
      </>
    ),
  },
  '/about': {
    title: 'About Us',
    body: (
      <>
        <p>SnapManch — "your moments, your manch" — is a community-first social app built in India. It connects families through private Family Circles and Groups, helps neighbours through city-based Local Help, and gives every community and organisation its own stage: communities, notice boards, event albums and time capsules.</p>
        <h3>Our promise</h3>
        <p>Free forever for communities. Zero-burn by design: compressed photos, no video hosting, no live streaming — just moments that matter.</p>
        <h3>Learn more</h3>
        <p>See our Privacy Policy, Terms of Service and Community Guidelines for how it all works.</p>
      </>
    ),
  },
};

function DeleteAccountBox() {
  const { session, signOut } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleDelete() {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const { error: rpcError } = await supabase.rpc('delete_user_account');
      if (rpcError) throw rpcError;
      await signOut();
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete your account. Please contact support.');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  if (done) {
    return (
      <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 flex items-center gap-2">
        <Check className="w-4 h-4" />
        Your account has been deleted.
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
        Please log in to the app first, then visit this page to delete your account.
      </div>
    );
  }

  return (
    <div className="mt-4">
      {!confirming ? (
        <button
          onClick={() => setConfirming(true)}
          className="w-full rounded-xl bg-red-600 py-3 text-sm font-bold text-white transition hover:bg-red-700"
        >
          Permanently delete my account
        </button>
      ) : (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-red-700">
            <AlertTriangle className="w-4 h-4" />
            This cannot be undone.
          </p>
          <div className="flex gap-2 mt-3">
            <button
              onClick={handleDelete}
              disabled={busy}
              className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Yes, delete everything
            </button>
            <button
              onClick={() => setConfirming(false)}
              className="rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 border border-slate-200 hover:bg-slate-100 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export const LEGAL_ROUTES = Object.keys(PAGES) as LegalRoute[];

const LINK_LABELS: Record<LegalRoute, string> = {
  '/privacy': 'Privacy Policy',
  '/terms': 'Terms of Service',
  '/delete-account': 'Delete Account & Data',
  '/guidelines': 'Community Guidelines',
  '/contact': 'Contact & Support',
  '/about': 'About Us',
};

export function LegalLinkList() {
  return (
    <ul className="mt-2 space-y-1">
      {LEGAL_ROUTES.map((r) => (
        <li key={r}>
          <a href={r} className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-teal-800 hover:bg-slate-100 transition">
            {LINK_LABELS[r]}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function LegalPage({ route }: { route: LegalRoute }) {
  const page = PAGES[route];
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200">
        <div className="max-w-lg mx-auto flex items-center justify-between px-4 py-3">
          <a href="/" className="flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-teal-900 transition">
            <ArrowLeft className="w-4 h-4" />
            Back
          </a>
          <Logo size={24} />
        </div>
      </header>
      <main className="max-w-lg mx-auto px-5 py-8">
        <h1 className="text-2xl font-extrabold text-teal-900 mb-5">{page.title}</h1>
        <div className="space-y-5 text-sm text-slate-700 leading-relaxed [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-teal-900 [&_h3]:mt-5 [&_p]:leading-relaxed">
          {page.body}
        </div>
        <footer className="mt-10 pt-5 border-t border-slate-200">
          <p className="text-[11px] text-slate-400">© {new Date().getFullYear()} SnapManch · snapmanch.in</p>
        </footer>
      </main>
    </div>
  );
}
