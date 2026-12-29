export type User = {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'RESPONSIBLE';
  office_id: string | null;
  office_name?: string;
  active?: boolean;
};
export type Office = { id: string; name: string };
export type Option = { id: string; label: string };
export type Question = {
  id: string;
  title: string;
  type: 'short' | 'long' | 'single' | 'multiple' | 'select' | 'scale' | 'matrix';
  required: boolean;
  options: Option[];
  rows: Option[];
  min: number;
  max: number;
  minLabel: string;
  maxLabel: string;
};
export type Definition = {
  description: string;
  thankYou: string;
  anonymous: boolean;
  accessMode: 'OPEN' | 'INVITE';
  identityFields: ('name' | 'email' | 'document')[];
  sections: { id: string; title: string; description: string; questions: Question[] }[];
};
export type Survey = {
  id: string;
  slug: string;
  created_by: string;
  office_id: string;
  office_name?: string;
  title: string;
  code: string;
  version: string;
  approval_date: string;
  status: 'DRAFT' | 'OPEN' | 'CLOSED' | 'ARCHIVED';
  published_at: string | null;
  definition: Definition;
  response_count?: number;
  created_at: string;
  updated_at: string;
};
export type Answers = Record<string, string | number | string[] | Record<string, string>>;
export type ResponseData = {
  id: string;
  identity: Record<string, string> | null;
  answers: Answers;
  created_at: string;
};
export type Distribution = { label: string; count: number; percentage: number };
export type QuestionSummary = {
  id: string;
  title: string;
  type: Question['type'];
  answered: number;
  average?: number | null;
  distribution?: Distribution[];
  texts?: string[];
  rows?: {
    id: string;
    label: string;
    answered: number;
    average: number | null;
    distribution: Distribution[];
  }[];
};
export type Results = {
  survey: Survey;
  responses: ResponseData[];
  summary: { id: string; title: string; questions: QuestionSummary[] }[];
};
