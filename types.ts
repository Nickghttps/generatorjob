
export interface JobFormInput {
  title: string;
  seniority: string;
  companyName: string;
  companyInfo?: string;
  keywords?: string;
  jobLink?: string;
  location?: string;
  salary?: string;
  workModel?: '' | 'Presencial' | 'Híbrido' | 'Remoto';
}

export interface JobDescription {
  id: string;
  timestamp: number;
  title: string;
  seniority: string;
  companyName?: string;
  publicId?: string;
  department: string;
  summary: string;
  responsibilities: string[];
  requirements: string[];
  niceToHave: string[];
  benefits: string[];
  keywords?: string;
  jobLink?: string;
  location?: string;
  salary?: string;
  workModel?: string;
  generatedBy?: 'ai' | 'template' | 'rules';
  aiNotice?: string;
}

export interface CompanyProfile {
  logoUrl?: string;
  sector?: string;
  city?: string;
  country?: string;
  website?: string;
  whatsapp?: string;
  description?: string;
  brandColor?: string;
}

export interface PublicJobInfo {
  publicId: string;
  title: string;
  seniority?: string;
  companyName?: string;
  company?: {
    name: string;
    logoUrl?: string;
    sector?: string;
    city?: string;
    country?: string;
    website?: string;
    description?: string;
    brandColor?: string;
  };
}

export interface AnalysisResult {
  matchPercentage: number;
  strengths: string[];
  gaps: string[];
  evidenceExcerpts?: string[];
  recommendation: string;
  suggestedQuestions: string[];
  generatedBy?: 'ai' | 'template' | 'rules';
  aiNotice?: string;
}

export interface CandidateAnalysis extends AnalysisResult {
  id: string;
  candidateName: string;
  jobTitle: string;
  timestamp: number;
  source?: 'Gmail' | 'Drive' | 'Manual' | 'LinkedIn' | 'Link Público';
  status?: 'processed' | 'pending';
  pendingReason?: 'trial_limit' | 'daily_limit' | 'error';
  contact?: string;
  publicJobId?: string;
  fileName?: string;
}

export interface ServerApplicationsResponse {
  applications: CandidateAnalysis[];
  hasPendingTrialLimit: boolean;
}

export interface InterviewScript {
  role: string;
  questions: {
    category: string;
    question: string;
    intent: string;
    expectedAnswer: string;
  }[];
}

export interface SavedInterviewScript extends InterviewScript {
  id: string;
  timestamp: number;
  focus?: string;
}

export interface InterviewPrefill {
  role: string;
  focus: string;
  candidateId?: string;
  candidateName?: string;
}

export interface UsageStatus {
  jobsUsed: number;
  jobsLimit: number;
  jobsRemaining: number;
  resumesUsed: number;
  resumesLimit: number;
  resumesRemaining: number;
  dailyJobsRemaining: number;
  dailyResumesRemaining: number;
  globalDailyCapReached: boolean;
}

export type AppView = 'generator' | 'analyst' | 'interview' | 'history';

export interface AuthCompany {
  id: string;
  email: string;
  companyName: string;
  profile?: CompanyProfile;
}

export interface MyJob {
  publicId: string;
  title: string;
  seniority: string;
  companyName: string;
  jobText: string;
  createdAt: number;
  candidateCount: number;
}
