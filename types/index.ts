// types/index.ts
export interface CustomDate {
  id: string;
  label: string; 
  date: string;  
}

export interface HackathonEvent {
  id?: string;
  event_name: string;
  event_mode: 'Online' | 'Offline' | 'Hybrid';
  organizer: string;
  registration_deadline: string; // YYYY-MM-DD
  event_url?: string;
  currency: 'USD' | 'INR'; 
  fee: number;
  my_notes?: string;
  status: 'Needs Research' | 'To Apply' | 'Applied' | 'Idea Submitted' | 'Selected' | 'Rejected';
  custom_dates?: CustomDate[]; 
  notify_before_days?: number; 
  is_pinned?: boolean; 
  prize_details?: string; // Resolved 'prize_details' missing compiler warning
  created_at?: string;
}