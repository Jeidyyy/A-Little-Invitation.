import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { ExternalLink, Search, ShieldCheck, ShieldOff, Users } from 'lucide-react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { useAuth } from '../context/AuthContext';
import type { DateInvitation, UserProfile } from '../types';

interface AdminDashboardViewProps {
  onOpenInvitation: (invitationId: string) => void;
}

function formatShortDate(date: Date | null): string {
  if (!date) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  onOpenInvitation,
}) => {
  const { user, isAdmin } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invitations, setInvitations] = useState<DateInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [inviteFilter, setInviteFilter] = useState<'all' | 'accepted' | 'pending'>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        const list: UserProfile[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: String(d.uid || docSnap.id),
            displayName: String(d.displayName || 'Unknown'),
            email: String(d.email || ''),
            photoURL: typeof d.photoURL === 'string' ? d.photoURL : undefined,
            role: d.role === 'admin' ? 'admin' : 'user',
            createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate() : null,
            lastLoginAt: d.lastLoginAt instanceof Timestamp ? d.lastLoginAt.toDate() : null,
          };
        });
        list.sort((a, b) => (b.lastLoginAt?.getTime() || 0) - (a.lastLoginAt?.getTime() || 0));
        setUsers(list);
        setLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    );

    const unsubInvites = onSnapshot(
      collection(db, 'invitations'),
      (snap) => {
        const list: DateInvitation[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            creatorId: String(d.creatorId || ''),
            creatorName: String(d.creatorName || ''),
            recipientName: String(d.recipientName || ''),
            question: String(d.question || ''),
            note: String(d.note || ''),
            status: d.status === 'accepted' ? 'accepted' : 'pending',
            noClicks: typeof d.noClicks === 'number' ? d.noClicks : 0,
            selectedDate: typeof d.selectedDate === 'string' ? d.selectedDate : undefined,
            respondentId: typeof d.respondentId === 'string' ? d.respondentId : undefined,
            respondentName: typeof d.respondentName === 'string' ? d.respondentName : undefined,
            respondentNote: typeof d.respondentNote === 'string' ? d.respondentNote : undefined,
            respondedAt: d.respondedAt instanceof Timestamp ? d.respondedAt.toDate() : null,
            createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate() : null,
            updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toDate() : null,
          };
        });
        list.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
        setInvitations(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'invitations');
      }
    );

    return () => {
      unsubUsers();
      unsubInvites();
    };
  }, [user, isAdmin]);

  const inviteCountByUser = useMemo(() => {
    const counts = new Map<string, number>();
    for (const inv of invitations) {
      counts.set(inv.creatorId, (counts.get(inv.creatorId) || 0) + 1);
    }
    return counts;
  }, [invitations]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [users, searchTerm]);

  const filteredInvitations = useMemo(() => {
    if (inviteFilter === 'all') return invitations;
    return invitations.filter((inv) => inv.status === inviteFilter);
  }, [invitations, inviteFilter]);

  const acceptedCount = useMemo(
    () => invitations.filter((i) => i.status === 'accepted').length,
    [invitations]
  );

  const handleToggleAdmin = async (target: UserProfile) => {
    if (!user || target.uid === user.uid) return;
    if (target.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) return;

    setBusyUid(target.uid);
    const makeAdmin = target.role !== 'admin';
    try {
      if (makeAdmin) {
        await setDoc(doc(db, 'admins', target.uid), {
          uid: target.uid,
          email: target.email,
          grantedBy: user.uid,
          createdAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'admins', target.uid));
      }

      await updateDoc(doc(db, 'users', target.uid), {
        role: makeAdmin ? 'admin' : 'user',
        lastLoginAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admins/${target.uid}`);
    } finally {
      setBusyUid(null);
    }
  };

  if (!isAdmin) {
    return (
      <div className="w-full max-w-xl mx-auto paper-card-surface rounded-3xl border border-rose-200 p-8 text-center">
        <h1 className="font-serif text-2xl font-semibold text-[#3D1D2A]">
          Admin access required
        </h1>
        <p className="mt-2 text-sm text-[#7A4E5E]">
          Only site administrators can view registered accounts and platform activity.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto space-y-8">
      {/* Admin Header */}
      <div>
        <p className="text-xs sm:text-sm font-medium text-[#8C5A6C]">
          Administration <span aria-hidden="true">·</span> Directory &amp; Invitations
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#3D1D2A] tracking-tight">
          Admin Overview
        </h1>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="paper-card-surface rounded-2xl border border-rose-200/80 p-5">
          <p className="text-xs font-medium text-[#8C5A6C]">Registered Users</p>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#3D1D2A] tabular-nums">
            {users.length}
          </p>
        </div>

        <div className="paper-card-surface rounded-2xl border border-rose-200/80 p-5">
          <p className="text-xs font-medium text-[#8C5A6C]">Total Invitations</p>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#3D1D2A] tabular-nums">
            {invitations.length}
          </p>
        </div>

        <div className="paper-card-surface rounded-2xl border border-rose-200/80 p-5">
          <p className="text-xs font-medium text-[#8C5A6C]">Accepted Dates</p>
          <p className="mt-2 font-serif text-3xl font-semibold text-rose-700 tabular-nums">
            {acceptedCount}
          </p>
        </div>

        <div className="paper-card-surface rounded-2xl border border-rose-200/80 p-5">
          <p className="text-xs font-medium text-[#8C5A6C]">Pending Replies</p>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#3D1D2A] tabular-nums">
            {invitations.length - acceptedCount}
          </p>
        </div>
      </div>

      {/* Registered Users Directory */}
      <section className="paper-card-surface rounded-3xl border border-rose-200/80 p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-rose-100">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#3D1D2A]">
              Registered Users
            </h2>
            <p className="mt-1 text-sm text-[#7A4E5E]">
              {users.length === 0
                ? 'No users have signed up yet.'
                : `${users.length} ${users.length === 1 ? 'user account' : 'user accounts'} registered on SweetNote.`}
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-[#8C5A6C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name or email…"
              aria-label="Search registered users"
              className="w-full rounded-full border border-rose-200 bg-white pl-9 pr-4 py-2 text-sm text-[#3D1D2A] placeholder:text-rose-300 focus-visible:outline-2 focus-visible:outline-rose-500"
            />
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-[#7A4E5E]">Loading user directory…</p>
        ) : filteredUsers.length === 0 ? (
          <div className="py-10 text-center">
            <Users className="w-9 h-9 mx-auto text-rose-300" strokeWidth={1.5} />
            <p className="mt-3 text-sm text-[#7A4E5E]">
              {users.length === 0
                ? 'No users found yet. Accounts appear here as soon as someone signs in.'
                : 'No users match your search.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-rose-100">
            {filteredUsers.map((u) => {
              const count = inviteCountByUser.get(u.uid) || 0;
              const isSelf = u.uid === user?.uid;
              const isPrimaryAdmin =
                u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

              return (
                <div
                  key={u.uid}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#3D1D2A] truncate">
                        {u.displayName}
                      </span>
                      <span aria-hidden="true" className="text-rose-300">
                        ·
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          u.role === 'admin' ? 'text-rose-700' : 'text-[#7A4E5E]'
                        }`}
                      >
                        {u.role === 'admin' ? 'Admin' : 'Member'}
                      </span>
                      {isSelf && (
                        <>
                          <span aria-hidden="true" className="text-rose-300">
                            ·
                          </span>
                          <span className="text-xs text-[#8C5A6C]">You</span>
                        </>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-[#7A4E5E] truncate">{u.email}</p>
                    <p className="mt-1 text-xs text-[#8C5A6C] tabular-nums">
                      Joined {formatShortDate(u.createdAt)} <span aria-hidden="true">·</span>{' '}
                      Last active {formatShortDate(u.lastLoginAt)}{' '}
                      <span aria-hidden="true">·</span> {count}{' '}
                      {count === 1 ? 'invitation' : 'invitations'}
                    </p>
                  </div>

                  {!isSelf && !isPrimaryAdmin && (
                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => void handleToggleAdmin(u)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-full border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-[#3D1D2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {u.role === 'admin' ? (
                        <>
                          <ShieldOff className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                          <span>Remove Admin</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                          <span>Make Admin</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* All Platform Invitations */}
      <section className="paper-card-surface rounded-3xl border border-rose-200/80 p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-rose-100">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#3D1D2A]">
              All Invitations
            </h2>
            <p className="mt-1 text-sm text-[#7A4E5E]">
              Every invitation created across accounts and its current reply status.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-rose-50 rounded-lg border border-rose-100 self-start sm:self-auto">
            {(['all', 'accepted', 'pending'] as const).map((filterKey) => (
              <button
                key={filterKey}
                type="button"
                onClick={() => setInviteFilter(filterKey)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inviteFilter === filterKey
                    ? 'bg-white text-[#3D1D2A] shadow-sm'
                    : 'text-[#7A4E5E] hover:text-[#3D1D2A]'
                }`}
              >
                {filterKey === 'all'
                  ? 'All'
                  : filterKey === 'accepted'
                  ? 'Accepted'
                  : 'Pending'}
              </button>
            ))}
          </div>
        </div>

        {filteredInvitations.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#7A4E5E]">
            No invitations in this category yet.
          </p>
        ) : (
          <div className="divide-y divide-rose-100">
            {filteredInvitations.map((inv) => (
              <div
                key={inv.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#8C5A6C] flex flex-wrap items-center gap-2">
                    <span>
                      {inv.creatorName} → {inv.recipientName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        inv.status === 'accepted' ? 'font-semibold text-rose-700' : ''
                      }
                    >
                      {inv.status === 'accepted' ? 'Accepted 💗' : 'Pending'}
                    </span>
                    {inv.selectedDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-[#3D1D2A]">
                          Date: {inv.selectedDate}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">NO clicks: {inv.noClicks}</span>
                  </div>
                  <p className="mt-1 font-serif text-base font-medium text-[#3D1D2A] truncate">
                    {inv.question}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenInvitation(inv.id)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-full border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-[#3D1D2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>View Card</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
