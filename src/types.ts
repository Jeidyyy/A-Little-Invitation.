export type UserRole = 'user' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  createdAt: Date | null;
  lastLoginAt: Date | null;
}

export type InvitationStatus = 'pending' | 'accepted';

export interface DateInvitation {
  id: string;
  creatorId: string;
  creatorName: string;
  recipientName: string;
  question: string;
  note: string;
  status: InvitationStatus;
  noClicks: number;
  selectedDate?: string;
  respondentId?: string;
  respondentName?: string;
  respondentNote?: string;
  respondedAt?: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}
