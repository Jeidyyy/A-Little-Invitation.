import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  CalendarHeart,
  Check,
  Copy,
  ExternalLink,
  HeartHandshake,
  Plus,
  Trash2,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType, sanitizeString } from '../firebase';
import { useAuth } from '../context/AuthContext';
import type { DateInvitation } from '../types';

interface UserDashboardViewProps {
  initialTab?: 'list' | 'create';
  onOpenInvitation: (invitationId: string) => void;
}

function formatDisplayDate(ymd?: string): string {
  if (!ymd) return '';
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return ymd;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export const UserDashboardView: React.FC<UserDashboardViewProps> = ({
  initialTab = 'list',
  onOpenInvitation,
}) => {
  const { user, profile } = useAuth();
  const [invitations, setInvitations] = useState<DateInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showComposer, setShowComposer] = useState(initialTab === 'create');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Composer fields
  const [recipientName, setRecipientName] = useState('');
  const [creatorName, setCreatorName] = useState('');
  const [question, setQuestion] = useState('Will you go on a date with me? 🥺❤️');
  const [note, setNote] = useState('Open with care — I made this just for you.');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [newlyCreatedId, setNewlyCreatedId] = useState<string | null>(null);

  useEffect(() => {
    setShowComposer(initialTab === 'create');
  }, [initialTab]);

  useEffect(() => {
    if (!creatorName && (profile?.displayName || user?.displayName)) {
      setCreatorName(profile?.displayName || user?.displayName || '');
    }
  }, [profile?.displayName, user?.displayName, creatorName]);

  useEffect(() => {
    if (!user) {
      setInvitations([]);
      setLoading(false);
      return;
    }

    const path = 'invitations';
    const q = query(collection(db, 'invitations'), where('creatorId', '==', user.uid));
    const unsubscribe = onSnapshot(
      q,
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

        list.sort((a, b) => {
          const ta = a.createdAt ? a.createdAt.getTime() : 0;
          const tb = b.createdAt ? b.createdAt.getTime() : 0;
          return tb - ta;
        });

        setInvitations(list);
        setLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const acceptedCount = useMemo(
    () => invitations.filter((inv) => inv.status === 'accepted').length,
    [invitations]
  );

  const getShareUrl = (id: string) => `${window.location.origin}/?invite=${id}`;

  const handleCopyLink = async (id: string) => {
    try {
      await navigator.clipboard.writeText(getShareUrl(id));
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);

    const cleanRecipient = sanitizeString(recipientName, 80);
    const cleanCreator = sanitizeString(creatorName, 80);
    const cleanQuestion = sanitizeString(question, 180);
    const cleanNote = sanitizeString(note, 300);

    if (!cleanRecipient) {
      setFormError("Please enter the name of the person you're inviting.");
      return;
    }
    if (!cleanCreator) {
      setFormError('Please enter your name.');
      return;
    }
    if (!cleanQuestion) {
      setFormError('Please enter your invitation question.');
      return;
    }

    setCreating(true);
    try {
      const docRef = await addDoc(collection(db, 'invitations'), {
        creatorId: user.uid,
        creatorName: cleanCreator,
        recipientName: cleanRecipient,
        question: cleanQuestion,
        note: cleanNote,
        status: 'pending',
        noClicks: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setNewlyCreatedId(docRef.id);
      setRecipientName('');
      setShowComposer(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'invitations');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'invitations', id));
      if (newlyCreatedId === id) {
        setNewlyCreatedId(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `invitations/${id}`);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs sm:text-sm font-medium text-[#8C5A6C]">
            Signed in as {profile?.displayName || user?.displayName || user?.email}
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#3D1D2A] tracking-tight">
            My Date Invitations
          </h1>
          <p className="mt-1.5 text-sm text-[#7A4E5E] tabular-nums">
            {invitations.length} created <span aria-hidden="true">·</span> {acceptedCount} answered yes
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowComposer((prev) => !prev);
            setNewlyCreatedId(null);
          }}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{showComposer ? 'Close Form' : 'Create New Invitation'}</span>
        </button>
      </div>

      {/* Newly created share banner */}
      {newlyCreatedId && (
        <div className="mb-6 rounded-2xl bg-[#FFF2F6] border border-rose-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#3D1D2A]">
              Your invitation is sealed and ready! 💌
            </h2>
            <p className="mt-1 text-sm text-[#7A4E5E]">
              Send this personal link to your special someone. Their answer will appear right here.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyLink(newlyCreatedId)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedId === newlyCreatedId ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenInvitation(newlyCreatedId)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full bg-white hover:bg-rose-50 text-[#3D1D2A] border border-rose-200 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
              <span>Preview</span>
            </button>
          </div>
        </div>
      )}

      {/* Composer form */}
      {showComposer && (
        <div className="mb-8 paper-card-surface rounded-3xl border border-rose-200/80 p-3 sm:p-4">
          <form
            onSubmit={handleCreate}
            className="stationery-stitch rounded-[20px] px-5 py-6 sm:px-8 sm:py-7"
          >
            <h2 className="font-serif text-2xl font-semibold text-[#3D1D2A]">
              Craft a Personal Invitation
            </h2>
            <p className="mt-1 text-sm text-[#7A4E5E]">
              Customize your question and send them the unique link to see their response.
            </p>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="recipient-name"
                  className="block text-xs font-semibold text-[#6B3E50] mb-1.5"
                >
                  Who are you asking?
                </label>
                <input
                  id="recipient-name"
                  type="text"
                  required
                  maxLength={80}
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="e.g. Sam"
                  className="w-full rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-sm text-[#3D1D2A] placeholder:text-rose-300 focus-visible:outline-2 focus-visible:outline-rose-500"
                />
              </div>

              <div>
                <label
                  htmlFor="creator-name"
                  className="block text-xs font-semibold text-[#6B3E50] mb-1.5"
                >
                  From (your name)
                </label>
                <input
                  id="creator-name"
                  type="text"
                  required
                  maxLength={80}
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-sm text-[#3D1D2A] placeholder:text-rose-300 focus-visible:outline-2 focus-visible:outline-rose-500"
                />
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="invite-question"
                className="block text-xs font-semibold text-[#6B3E50] mb-1.5"
              >
                The Big Question
              </label>
              <input
                id="invite-question"
                type="text"
                required
                maxLength={180}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className="w-full rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-sm text-[#3D1D2A] focus-visible:outline-2 focus-visible:outline-rose-500"
              />
            </div>

            <div className="mt-4">
              <label
                htmlFor="invite-note"
                className="block text-xs font-semibold text-[#6B3E50] mb-1.5"
              >
                Sweet Note (optional)
              </label>
              <textarea
                id="invite-note"
                rows={2}
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-sm text-[#3D1D2A] focus-visible:outline-2 focus-visible:outline-rose-500"
              />
            </div>

            {formError && (
              <p className="mt-3 text-xs font-medium text-rose-700" role="alert">
                {formError}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="min-h-[42px] px-5 py-2 rounded-full border border-rose-200 bg-white hover:bg-rose-50 text-sm font-medium text-[#7A4E5E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="min-h-[42px] px-6 py-2 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {creating ? 'Creating…' : 'Create & Get Share Link 💌'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Invitations list */}
      {loading ? (
        <div className="paper-card-surface rounded-3xl border border-rose-200/80 p-8 text-center">
          <p className="text-sm text-[#7A4E5E]">Loading your invitations…</p>
        </div>
      ) : invitations.length === 0 ? (
        <div className="paper-card-surface rounded-3xl border border-rose-200/80 p-3 sm:p-4">
          <div className="stationery-stitch rounded-[20px] px-6 py-12 text-center">
            <HeartHandshake className="w-10 h-10 mx-auto text-rose-400" strokeWidth={1.5} />
            <h2 className="mt-4 font-serif text-2xl font-semibold text-[#3D1D2A]">
              No invitations sent yet
            </h2>
            <p className="mt-2 text-sm text-[#7A4E5E] max-w-md mx-auto">
              Create your first handmade date invitation, share the link with someone special, and check back here to see their answer.
            </p>
            <button
              type="button"
              onClick={() => setShowComposer(true)}
              className="mt-6 inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Write Your First Invitation</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {invitations.map((inv) => {
            const isAccepted = inv.status === 'accepted';
            return (
              <article
                key={inv.id}
                className="paper-card-surface rounded-2xl border border-rose-200/80 p-5 sm:p-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#8C5A6C] flex flex-wrap items-center gap-2">
                      <span>To {inv.recipientName}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          isAccepted ? 'font-semibold text-rose-700' : 'text-[#8C5A6C]'
                        }
                      >
                        {isAccepted ? 'Answered YES 💗' : 'Waiting for reply'}
                      </span>
                      {inv.noClicks > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            Clicked NO {inv.noClicks} {inv.noClicks === 1 ? 'time' : 'times'} 😭
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="mt-1.5 font-serif text-xl font-semibold text-[#3D1D2A]">
                      {inv.question}
                    </h3>

                    {isAccepted && inv.selectedDate ? (
                      <div className="mt-3 pt-3 border-t border-rose-100 text-sm text-[#3D1D2A] space-y-1">
                        <p className="flex items-center gap-2 font-medium text-rose-800">
                          <CalendarHeart className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>
                            Date chosen: {formatDisplayDate(inv.selectedDate)}
                          </span>
                        </p>
                        {inv.respondentName && (
                          <p className="text-xs text-[#7A4E5E]">
                            Confirmed by {inv.respondentName}
                          </p>
                        )}
                        {inv.respondentNote && (
                          <p className="font-serif italic text-sm text-[#5C3141] pt-1">
                            &ldquo;{inv.respondentNote}&rdquo;
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[#7A4E5E]">
                        Share the link below so {inv.recipientName} can reply and pick a date.
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyLink(inv.id)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-[#FFF2F6] hover:bg-[#FFE4ED] text-[#881337] border border-rose-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedId === inv.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenInvitation(inv.id)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-white hover:bg-rose-50 text-[#3D1D2A] border border-rose-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(inv.id)}
                      aria-label={`Delete invitation for ${inv.recipientName}`}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full text-[#8C5A6C] hover:text-rose-700 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
