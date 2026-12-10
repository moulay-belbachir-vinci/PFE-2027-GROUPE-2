export type DeferralRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface SubscriptionDeferralInput {
  subscriptionId: string;
  incapacityStartDate: string;
  incapacityEndDate: string;
  certificate: File;
  comment?: string;
}

export interface SubscriptionDeferralResponse {
  id: string;
  subscription_id: string;
  incapacity_start_date: string;
  incapacity_end_date: string;
  file_name: string;
  status: DeferralRequestStatus;
  created_at: string;
}
