import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, getDoc, serverTimestamp, Timestamp, updateDoc } from 'firebase/firestore';
import { ArrowLeft, Check, RotateCcw, Sparkles } from 'lucide-react';
import { db, handleFirestoreError, OperationType, sanitizeString } from '../firebase';
import { useAuth } from '../context/AuthContext';
import type { DateInvitation } from '../types';
import { IllustrationFrame } from './IllustrationFrame';
import { StationeryCalendar } from './StationeryCalendar';

const ENVELOPE_IMAGE = '/src/assets/images/cute_love_envelope_1796049595307.jpg';
const PLEADING_IMAGE = '/src/assets/images/cute_pleading_plush_1796049594246.jpg';
const BOUQUET_IMAGE = '/src/assets/images/cute_celebration_bouquet_1796049594576.jpg';

const PLAYFUL_NO_MESSAGES = [
  'Are you sure? 🥺',
  'Please reconsider HAHAHA 😭',
  "I'll ask again... YES? 💗",
  'Wrong answer? Try again! 🤨',
  'Pretty please? 🥹',
  'One more chance? ❤️',
  'Look at this little bunny begging... 🥺🐰',
  "My heart can't take another NO, try YES? 💕",
  'I think your finger slipped! Let’s try again 😂💗',
  "Okay fine, I'll just keep asking sweetly 🥰❤️",
];

function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseYmd(ymd: string): Date | null {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

interface InvitationCardViewProps {
  invitationId: string | null;
  onTriggerConfetti: () => void;
  onCelebratingChange: (celebrating: boolean) => void;
  onExitInvite?: () => void;
  onOpenCreate?: () => void;
}

export const InvitationCardView: React.FC<InvitationCardViewProps> = ({
  invitationId,
  onTriggerConfetti,
  onCelebratingChange,
  onExitInvite,
  onOpenCreate,
}) => {
  const { user, signIn, signingIn } = useAuth();

  const [loadingInvite, setLoadingInvite] = useState(Boolean(invitationId));
  const [notFound, setNotFound] = useState(false);
  const [liveInvite, setLiveInvite] = useState<DateInvitation | null>(null);

  const [step, setStep] = useState<'ask' | 'accepted'>('ask');
  const [noClicks, setNoClicks] = useState(0);
  const [noWobbleKey, setNoWobbleKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [replyNote, setReplyNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedSaved, setConfirmedSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Load live invitation if invitationId is provided
  useEffect(() => {
    let active = true;
    onCelebratingChange(false);

    if (!invitationId) {
      setLiveInvite(null);
      setLoadingInvite(false);
      setNotFound(false);
      setStep('ask');
      setNoClicks(0);
      setSelectedDate(null);
      setConfirmedSaved(false);
      return;
    }

    setLoadingInvite(true);
    setNotFound(false);
    setConfirmedSaved(false);
    setSaveError(null);

    const loadInvitation = async () => {
      const path = `invitations/${invitationId}`;
      try {
        const snap = await getDoc(doc(db, 'invitations', invitationId));
        if (!active) return;

        if (!snap.exists()) {
          setNotFound(true);
          setLiveInvite(null);
          setLoadingInvite(false);
          return;
        }

        const d = snap.data();
        const parsed: DateInvitation = {
          id: snap.id,
          creatorId: String(d.creatorId || ''),
          creatorName: String(d.creatorName || 'Someone Special'),
          recipientName: String(d.recipientName || 'You'),
          question: String(d.question || 'Will you go on a date with me? 🥺❤️'),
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

        setLiveInvite(parsed);
        setNoClicks(parsed.noClicks);

        if (parsed.status === 'accepted') {
          setStep('accepted');
          setConfirmedSaved(true);
          if (parsed.selectedDate) {
            setSelectedDate(parseYmd(parsed.selectedDate));
          }
          onCelebratingChange(true);
          onTriggerConfetti();
        } else {
          setStep('ask');
          setSelectedDate(null);
          onCelebratingChange(false);
        }
        setLoadingInvite(false);
      } catch (err) {
        if (!active) return;
        handleFirestoreError(err, OperationType.GET, path);
      }
    };

    void loadInvitation();

    return () => {
      active = false;
    };
  }, [invitationId]);

  const handleNoClick = () => {
    setNoClicks((prev) => prev + 1);
    setNoWobbleKey((prev) => prev + 1);
  };

  const handleYesClick = () => {
    setStep('accepted');
    onCelebratingChange(true);
    onTriggerConfetti();
  };

  const handleSelectDate = (date: Date) => {
    setSelectedDate(date);
    setSaveError(null);
    if (!liveInvite) {
      // Demo mode confirms immediately when a date is picked
      setConfirmedSaved(true);
      onTriggerConfetti();
    }
  };

  const handleConfirmLiveAnswer = async () => {
    if (!liveInvite || !selectedDate) return;
    setSaveError(null);
    setSubmitting(true);

    try {
      let currentUser = user;
      if (!currentUser) {
        currentUser = await signIn();
      }
      if (!currentUser) {
        setSaveError('Please sign in with Google to send your answer.');
        setSubmitting(false);
        return;
      }

      const path = `invitations/${liveInvite.id}`;
      const respondentName = sanitizeString(
        currentUser.displayName || currentUser.email?.split('@')[0] || liveInvite.recipientName,
        80
      );
      const cleanNote = sanitizeString(replyNote, 300);
      const finalNoClicks = Math.max(noClicks, liveInvite.noClicks);
      const selectedYmd = formatYmd(selectedDate);

      const updatePayload: Record<string, unknown> = {
        status: 'accepted',
        noClicks: finalNoClicks,
        selectedDate: selectedYmd,
        respondentId: currentUser.uid,
        respondentName: respondentName || 'Sweetheart',
        respondedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanNote) {
        updatePayload.respondentNote = cleanNote;
      }

      await updateDoc(doc(db, 'invitations', liveInvite.id), updatePayload);

      setLiveInvite({
        ...liveInvite,
        status: 'accepted',
        noClicks: finalNoClicks,
        selectedDate: selectedYmd,
        respondentId: currentUser.uid,
        respondentName: respondentName || 'Sweetheart',
        respondentNote: cleanNote || undefined,
      });
      setConfirmedSaved(true);
      onTriggerConfetti();
    } catch (err) {
      if (liveInvite) {
        handleFirestoreError(err, OperationType.UPDATE, `invitations/${liveInvite.id}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetDemo = () => {
    if (liveInvite) return;
    setStep('ask');
    setNoClicks(0);
    setSelectedDate(null);
    setConfirmedSaved(false);
    onCelebratingChange(false);
  };

  const currentNoMessage =
    noClicks > 0
      ? PLAYFUL_NO_MESSAGES[(noClicks - 1) % PLAYFUL_NO_MESSAGES.length]
      : null;

  const yesScale = Math.min(1 + noClicks * 0.045, 1.24);

  const formattedSelectedDate = selectedDate
    ? selectedDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  if (loadingInvite) {
    return (
      <div className="w-full max-w-xl mx-auto">
        <div className="paper-card-surface rounded-3xl border border-rose-200/80 p-3 sm:p-4">
          <div className="stationery-stitch rounded-[20px] px-6 py-16 text-center">
            <p className="font-serif text-xl text-[#3D1D2A]">Opening your invitation…</p>
            <p className="mt-2 text-sm text-[#7A4E5E]">Unsealing the envelope with care</p>
          </div>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="w-full max-w-xl mx-auto">
        <div className="paper-card-surface rounded-3xl border border-rose-200/80 p-3 sm:p-4">
          <div className="stationery-stitch rounded-[20px] px-6 py-12 text-center">
            <IllustrationFrame
              src={ENVELOPE_IMAGE}
              alt="Pastel pink handmade envelope"
              variantKey="not-found"
            />
            <h1 className="mt-6 font-serif text-2xl sm:text-3xl font-semibold text-[#3D1D2A]">
              This invitation could not be found
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#7A4E5E]">
              The link may have expired or been removed by its sender.
            </p>
            {onExitInvite && (
              <button
                type="button"
                onClick={onExitInvite}
                className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Go to Home</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const questionText = liveInvite
    ? liveInvite.question
    : 'Will you go on a date with me? 🥺❤️';

  const noteText = liveInvite
    ? liveInvite.note || 'Open with care — I made this just for you.'
    : 'Open with care — I made this just for you.';

  return (
    <div className="w-full max-w-xl mx-auto">
      {/* Quiet editorial header above the card */}
      <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-medium tracking-wide text-[#8C5A6C] mb-4">
        {liveInvite ? (
          <>
            <span>To {liveInvite.recipientName}</span>
            <span aria-hidden="true">·</span>
            <span>From {liveInvite.creatorName}</span>
          </>
        ) : (
          <>
            <span>Special Delivery</span>
            <span aria-hidden="true">·</span>
            <span>Handmade Invitation</span>
          </>
        )}
      </div>

      {/* Handmade Stationery Card */}
      <div className="paper-card-surface rounded-3xl border border-rose-200/80 p-3 sm:p-4">
        <div className="stationery-stitch rounded-[20px] px-5 py-7 sm:px-9 sm:py-10">
          <AnimatePresence mode="wait">
            {step === 'ask' ? (
              <motion.section
                key="ask-screen"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center text-center"
              >
                <IllustrationFrame
                  src={noClicks === 0 ? ENVELOPE_IMAGE : PLEADING_IMAGE}
                  alt={
                    noClicks === 0
                      ? 'Pastel pink handmade envelope sealed with a red heart wax seal'
                      : 'Cute plush bunny holding a pink paper heart with pleading eyes'
                  }
                  variantKey={noClicks === 0 ? 'envelope' : 'pleading'}
                />

                <h1 className="mt-7 font-serif text-3xl sm:text-4xl font-semibold text-[#3D1D2A] leading-tight tracking-tight [text-wrap:balance]">
                  {questionText}
                </h1>

                <div className="min-h-[3.25rem] mt-4 flex items-center justify-center w-full">
                  <AnimatePresence mode="wait">
                    {currentNoMessage ? (
                      <motion.p
                        key={`no-msg-${noClicks}`}
                        initial={{ opacity: 0, y: 6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        aria-live="polite"
                        className="font-serif italic text-lg sm:text-xl text-rose-700 px-3"
                      >
                        {currentNoMessage}
                      </motion.p>
                    ) : (
                      <p className="text-sm sm:text-base text-[#7A4E5E] max-w-md [text-wrap:balance]">
                        {noteText}
                      </p>
                    )}
                  </AnimatePresence>
                </div>

                {/* YES and NO buttons always visible and clickable */}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-4 w-full">
                  <motion.button
                    type="button"
                    onClick={handleYesClick}
                    animate={{ scale: yesScale }}
                    whileHover={{ scale: yesScale * 1.04 }}
                    whileTap={{ scale: yesScale * 0.96 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    className="min-h-[48px] px-8 py-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-semibold text-base sm:text-lg shadow-[0_8px_20px_-6px_rgba(225,29,72,0.5)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-rose-600"
                  >
                    YES 💗
                  </motion.button>

                  <motion.button
                    key={`no-btn-${noWobbleKey}`}
                    type="button"
                    onClick={handleNoClick}
                    animate={noWobbleKey > 0 ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ duration: 0.32 }}
                    className="min-h-[48px] px-8 py-3 rounded-full bg-[#FFF2F6] hover:bg-[#FFE4ED] text-[#881337] border border-rose-200 font-semibold text-base sm:text-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-rose-500"
                  >
                    NO 😭
                  </motion.button>
                </div>
              </motion.section>
            ) : (
              <motion.section
                key="accepted-screen"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center text-center"
              >
                <IllustrationFrame
                  src={BOUQUET_IMAGE}
                  alt="Watercolor bouquet of pastel pink roses tied with a blush silk ribbon bow"
                  variantKey="bouquet"
                />

                <h1 className="mt-6 font-serif text-3xl sm:text-4xl font-semibold text-[#3D1D2A] leading-tight tracking-tight [text-wrap:balance]">
                  YAYYYY! I knew you&apos;d say yes! 🥰❤️
                </h1>

                <div className="w-16 h-px bg-rose-200 my-5" aria-hidden="true" />

                {!confirmedSaved && (
                  <>
                    <h2 className="font-serif italic text-xl sm:text-2xl text-rose-800 mb-5 [text-wrap:balance]">
                      What date are you free? 📅💕
                    </h2>

                    <StationeryCalendar
                      selectedDate={selectedDate}
                      onSelectDate={handleSelectDate}
                    />
                  </>
                )}

                {/* For live invites, show optional note + confirm button once a date is picked */}
                {liveInvite && !confirmedSaved && selectedDate && formattedSelectedDate && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-5 w-full max-w-md rounded-2xl bg-[#FFF6F9] border border-rose-200 p-4 text-left"
                  >
                    <p className="text-sm font-medium text-[#3D1D2A] text-center">
                      Chosen date:{' '}
                      <span className="font-semibold text-rose-700">
                        {formattedSelectedDate}
                      </span>
                    </p>

                    <label
                      htmlFor="respondent-note-input"
                      className="block mt-3 text-xs font-medium text-[#7A4E5E]"
                    >
                      Leave a sweet note for {liveInvite.creatorName} (optional)
                    </label>
                    <input
                      id="respondent-note-input"
                      type="text"
                      maxLength={300}
                      value={replyNote}
                      onChange={(e) => setReplyNote(e.target.value)}
                      placeholder="I can't wait! Let's get coffee or dinner 💕"
                      className="mt-1.5 w-full rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-sm text-[#3D1D2A] placeholder:text-rose-300 focus-visible:outline-2 focus-visible:outline-rose-500"
                    />

                    {saveError && (
                      <p className="mt-2 text-xs font-medium text-rose-700" role="alert">
                        {saveError}
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={submitting || signingIn}
                      onClick={() => void handleConfirmLiveAnswer()}
                      className="mt-4 w-full min-h-[44px] px-6 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {submitting
                          ? 'Sending your answer…'
                          : user
                          ? 'Confirm This Date 💖'
                          : 'Sign in with Google & Send Answer 💖'}
                      </span>
                    </button>
                  </motion.div>
                )}

                {/* Confirmed keepsake message */}
                <AnimatePresence mode="wait">
                  {confirmedSaved && formattedSelectedDate && (
                    <motion.div
                      key={formattedSelectedDate}
                      initial={{ opacity: 0, y: 10, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      aria-live="polite"
                      className="mt-4 w-full max-w-md rounded-2xl bg-[#FFF2F6] border border-rose-200 px-5 py-6"
                    >
                      <p className="font-serif text-xl sm:text-2xl font-semibold text-rose-800 leading-snug">
                        It&apos;s a date! Can&apos;t wait to see you! 💖
                      </p>
                      <p className="mt-2 text-sm text-[#7A4E5E] tabular-nums">
                        Saved on our calendar <span aria-hidden="true">·</span>{' '}
                        <span className="font-semibold text-[#3D1D2A]">
                          {formattedSelectedDate}
                        </span>
                      </p>

                      {liveInvite?.respondentName && (
                        <p className="mt-2 text-xs text-[#8C5A6C]">
                          Answered by{' '}
                          <span className="font-medium text-[#3D1D2A]">
                            {liveInvite.respondentName}
                          </span>
                          {liveInvite.noClicks > 0 && (
                            <>
                              {' '}
                              <span aria-hidden="true">·</span> Clicked NO{' '}
                              <span className="tabular-nums">{liveInvite.noClicks}</span>{' '}
                              {liveInvite.noClicks === 1 ? 'time' : 'times'} first 😭
                            </>
                          )}
                        </p>
                      )}

                      {liveInvite?.respondentNote && (
                        <p className="mt-3 pt-3 border-t border-rose-200/70 font-serif italic text-sm text-[#3D1D2A]">
                          &ldquo;{liveInvite.respondentNote}&rdquo;
                        </p>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-5 text-xs sm:text-sm text-[#8C5A6C]">
                  <button
                    type="button"
                    onClick={onTriggerConfetti}
                    className="inline-flex items-center gap-1.5 hover:text-rose-700 transition-colors py-1.5 px-2 rounded-md whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-rose-500"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Replay confetti</span>
                  </button>

                  {!liveInvite && (
                    <>
                      <span aria-hidden="true" className="text-rose-300">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={handleResetDemo}
                        className="inline-flex items-center gap-1.5 hover:text-rose-700 transition-colors py-1.5 px-2 rounded-md whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-rose-500"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ask again</span>
                      </button>
                    </>
                  )}
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Helpful action strip below card */}
      <div className="mt-5 text-center">
        {liveInvite && onExitInvite ? (
          <button
            type="button"
            onClick={onExitInvite}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8C5A6C] hover:text-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to SweetNote</span>
          </button>
        ) : (
          onOpenCreate && (
            <p className="text-sm text-[#7A4E5E]">
              Want to send your own personalized invitation?{' '}
              <button
                type="button"
                onClick={onOpenCreate}
                className="font-semibold text-rose-700 hover:text-rose-800 underline underline-offset-4 cursor-pointer"
              >
                Create an invite &amp; see their answer
              </button>
            </p>
          )
        )}
      </div>
    </div>
  );
};
