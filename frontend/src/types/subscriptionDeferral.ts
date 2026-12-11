export type DeferralRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type DeferralDecision = Exclude<DeferralRequestStatus, 'PENDING'>;

export interface SubscriptionDeferralInput {
  subscriptionId: string;
  incapacityStartDate: string;
  incapacityEndDate: string;
  certificate: File;
  comment?: string;
}

export interface UpdateSubscriptionDeferralInput {
  id: string;
  incapacityStartDate: string;
  incapacityEndDate: string;
  certificate?: File | null;
  comment?: string;
}

export interface SubscriptionDeferralResponse {
  id: string;
  subscription_id: string;
  user_id?: string;
  incapacity_start_date: string;
  incapacity_end_date: string;
  incapacity_days?: number;
  comment?: string | null;
  file_name: string;
  content_type?: string;
  size_bytes?: number;
  status: DeferralRequestStatus;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  activity_name?: string;
  formula_description?: string;
  subscription_start_date?: string | null;
  subscription_end_date?: string | null;
  subscription_status?: string;
}

export interface SubscriptionDeferral extends SubscriptionDeferralResponse {
  user_id: string;
  incapacity_days: number;
  comment: string | null;
  content_type: string;
  size_bytes: number;
  reviewed_by: string | null;
  reviewed_at: string | null;
  first_name: string;
  last_name: string;
  email: string;
  activity_name: string;
  formula_description: string;
  subscription_start_date: string | null;
  subscription_end_date: string | null;
  subscription_status: string;
}
