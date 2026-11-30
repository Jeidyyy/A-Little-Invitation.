import React, { useEffect, useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { FloatingHearts } from './components/FloatingHearts';
import { ConfettiBurst } from './components/ConfettiBurst';
import { InvitationCardView } from './components/InvitationCardView';
import { UserDashboardView } from './components/UserDashboardView';
import { AdminDashboardView } from './components/AdminDashboardView';

type AppTab = 'card' | 'invites' | 'create' | 'admin';

function readInviteIdFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('invite');
  return raw && /^[a-zA-Z0-9_-]{1,128}$/.test(raw) ? raw : null;
}

export default function App() {
  const { user, isAdmin, signingIn, authError, signIn, logout, clearAuthError } =
    useAuth();

  const [inviteId, setInviteId] = useState<string | null>(() => readInviteIdFromUrl());
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    readInviteIdFromUrl() ? 'card' : 'card'
  );
  const [celebrating, setCelebrating] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  useEffect(() => {
    const onPopState = () => {
      const nextInvite = readInviteIdFromUrl();
      setInviteId(nextInvite);
      if (nextInvite) {
        setActiveTab('card');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToInvite = (id: string | null) => {
    const url = new URL(window.location.href);
    if (id) {
      url.searchParams.set('invite', id);
    } else {
      url.searchParams.delete('invite');
    }
    window.history.pushState({}, '', url.toString());
    setInviteId(id);
    setActiveTab('card');
  };

  const handleSelectTab = (tab: AppTab) => {
    clearAuthError();
    if (tab !== 'card' && inviteId) {
      const url = new URL(window.location.href);
      url.searchParams.delete('invite');
      window.history.pushState({}, '', url.toString());
      setInviteId(null);
      setCelebrating(false);
    }
    setActiveTab(tab);
  };

  const handleOpenCreateFlow = async () => {
    if (!user) {
      const signedInUser = await signIn();
      if (signedInUser) {
        handleSelectTab('create');
      }
      return;
    }
    handleSelectTab('create');
  };

  const handleSignInClick = async () => {
    const signedInUser = await signIn();
    if (signedInUser && !inviteId && activeTab === 'card') {
      setActiveTab('invites');
    }
  };

  const triggerConfetti = () => {
    setConfettiKey((k) => k + 1);
  };

  const needsSignInPrompt =
    !user && (activeTab === 'invites' || activeTab === 'create' || activeTab === 'admin');

  return (
    <div className="relative min-h-screen w-full flex flex-col">
      <FloatingHearts celebrating={celebrating} />
      <ConfettiBurst triggerKey={confettiKey} />

      {/* 3-Zone Top Bar */}
      <header className="relative z-20 w-full border-b border-rose-200/60 bg-white/75 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateToInvite(null)}
            className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#3D1D2A] hover:text-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            SweetNote
          </button>

          {/* Zone 2: Single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#7A4E5E]"
          >
            <button
              type="button"
              onClick={() => handleSelectTab('card')}
              className={`hover:text-[#3D1D2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 ${
                activeTab === 'card'
                  ? 'text-rose-700 underline underline-offset-8 decoration-rose-400 decoration-2'
                  : ''
              }`}
            >
              Invitation
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('invites')}
              className={`hover:text-[#3D1D2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 ${
                activeTab === 'invites'
                  ? 'text-rose-700 underline underline-offset-8 decoration-rose-400 decoration-2'
                  : ''
              }`}
            >
              My Invitations
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('create')}
              className={`hover:text-[#3D1D2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 ${
                activeTab === 'create'
                  ? 'text-rose-700 underline underline-offset-8 decoration-rose-400 decoration-2'
                  : ''
              }`}
            >
              Create Invite
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => handleSelectTab('admin')}
                className={`hover:text-[#3D1D2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 ${
                  activeTab === 'admin'
                    ? 'text-rose-700 underline underline-offset-8 decoration-rose-400 decoration-2'
                    : ''
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          {/* Zone 3: Primary Account Action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-full bg-[#FFF2F6] hover:bg-[#FFE4ED] text-[#881337] border border-rose-200 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignInClick()}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{signingIn ? 'Signing in…' : 'Sign In'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Compact mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden flex items-center justify-center gap-4 px-4 pb-2.5 text-xs font-medium text-[#7A4E5E] overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => handleSelectTab('card')}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer ${
              activeTab === 'card' ? 'text-rose-700 font-semibold' : ''
            }`}
          >
            Invitation
          </button>
          <button
            type="button"
            onClick={() => handleSelectTab('invites')}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer ${
              activeTab === 'invites' ? 'text-rose-700 font-semibold' : ''
            }`}
          >
            My Invitations
          </button>
          <button
            type="button"
            onClick={() => handleSelectTab('create')}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer ${
              activeTab === 'create' ? 'text-rose-700 font-semibold' : ''
            }`}
          >
            Create Invite
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleSelectTab('admin')}
              className={`whitespace-nowrap shrink-0 py-1 cursor-pointer ${
                activeTab === 'admin' ? 'text-rose-700 font-semibold' : ''
              }`}
            >
              Admin
            </button>
          )}
        </nav>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        {authError && (
          <div
            role="alert"
            className="mb-6 w-full max-w-xl rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 text-center"
          >
            {authError}
          </div>
        )}

        {activeTab === 'card' && (
          <InvitationCardView
            invitationId={inviteId}
            onTriggerConfetti={triggerConfetti}
            onCelebratingChange={setCelebrating}
            onExitInvite={inviteId ? () => navigateToInvite(null) : undefined}
            onOpenCreate={() => void handleOpenCreateFlow()}
          />
        )}

        {needsSignInPrompt && (
          <div className="w-full max-w-md mx-auto paper-card-surface rounded-3xl border border-rose-200/80 p-3 sm:p-4">
            <div className="stationery-stitch rounded-[20px] px-6 py-10 text-center">
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#3D1D2A]">
                Sign in to your SweetNote account
              </h1>
              <p className="mt-3 text-sm text-[#7A4E5E] leading-relaxed">
                Create personal date invitations, share your link, and see whether they said yes and which date they picked.
              </p>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signIn()}
                className="mt-6 inline-flex items-center justify-center gap-2 min-h-[44px] px-7 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{signingIn ? 'Signing in…' : 'Continue with Google'}</span>
              </button>
            </div>
          </div>
        )}

        {user && activeTab === 'invites' && (
          <UserDashboardView
            initialTab="list"
            onOpenInvitation={(id) => navigateToInvite(id)}
          />
        )}

        {user && activeTab === 'create' && (
          <UserDashboardView
            initialTab="create"
            onOpenInvitation={(id) => navigateToInvite(id)}
          />
        )}

        {user && activeTab === 'admin' && (
          <AdminDashboardView onOpenInvitation={(id) => navigateToInvite(id)} />
        )}
      </main>
    </div>
  );
}
