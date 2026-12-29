// Response shapes of the API described in docs/06-api-endpoints.md.

export type Role = 'ADMIN' | 'MANAGER' | 'LEADER' | 'LECTURER' | 'MENTOR' | 'STUDENT' | 'SUPER_ADMIN';
export type SupervisorKind = 'LECTURER' | 'MENTOR';
export type UserStatus = 'PENDING' | 'ACTIVE' | 'LOCKED';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type PlanStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED';
export type ReceptionStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED';
export type EnrollmentStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'NOT_COMPLETED' | 'WITHDRAWN';
/** Stored status plus the time-dependent states derived on read. */
export type EnrollmentDisplay = EnrollmentStatus | 'ONGOING';
export type ActivityStatus = 'PLANNED' | 'COMPLETED' | 'CANCELLED';
export type ActivityDisplay = 'UPCOMING' | 'ONGOING' | 'OVERDUE' | 'COMPLETED' | 'CANCELLED';
export type AttendanceStatus = 'PRESENT' | 'EXCUSED' | 'ABSENT';
export type SubmissionStatus = 'SUBMITTED' | 'NEEDS_REVISION' | 'CONFIRMED' | 'RECALLED';
export type EvidenceStatus = 'NOT_SUBMITTED' | 'SUBMITTED' | 'NEEDS_REVISION' | 'CONFIRMED';
export type FeedbackStatus = 'DRAFT' | 'SENT';
export type EvaluationStatus = 'DRAFT' | 'SUBMITTED';
export type EvaluationDisplay = 'NOT_STARTED' | EvaluationStatus;
export type ResultStatus = 'AGGREGATED' | 'HELD' | 'PUBLISHED';
/** How far the score of one student has come, as the reader's side sees it. WAITING: the school has not handed in its form. */
export type ScoreState = 'NOT_STARTED' | 'DRAFT' | 'SUBMITTED' | 'WAITING' | 'READY' | 'HELD' | 'PUBLISHED';
export type NotificationStatus = 'DRAFT' | 'SENT';
export type JournalStatus = 'DRAFT' | 'SUBMITTED' | 'NEEDS_REVISION' | 'CONFIRMED';
export type DocumentCategory = 'EVALUATION_FORM' | 'JOURNAL_FORM' | 'REPORT_FORM' | 'OTHER_FORM' | 'GUIDE';
export type DirectiveKind = 'GUIDANCE' | 'ADJUSTMENT';
/** 3 is the summer term. */
export type Semester = 1 | 2 | 3;

export interface Items<T> { data: T[] }
/** `counts` are the rows of each status in the reader's scope. Search and filters do not change them. */
export interface Paged<T> extends Items<T> { meta: { page: number; pageSize: number; total: number }; counts?: Record<string, number> }
export interface Ref { id: string; name: string }

export interface Me {
  id: string;
  username: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  roles: Role[];
  mustChangePassword: boolean;
}
export interface Session { accessToken: string; user: Me }
/** The signed-in person's own record. Fields that do not belong to their role are null. */
export interface Profile {
  username: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  roles: Role[];
  lecturerCode: string | null;
  academicTitle: string | null;
  position: string | null;
  hostSchoolName: string | null;
  studentCode: string | null;
  className: string | null;
  cohort: string | null;
  majorName: string | null;
}
export interface PermissionInfo { code: string; group: string; label: string }
export interface PermissionMatrix { roles: Role[]; permissions: PermissionInfo[]; grants: { role: Role; code: string }[] }

export interface UserRow {
  id: string;
  code: string;
  username: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  roles: Role[];
  status: UserStatus;
  lastLoginAt: string | null;
}
export interface AuditRow {
  id: number;
  at: string;
  actor: string;
  actorRole: Role | null;
  action: string;
  entityType: string;
  label: string;
  reason: string | null;
}

export interface AcademicYear { id: string; name: string; startDate: string; endDate: string }
export interface Major { id: string; code: string; name: string; faculty: string | null; isActive: boolean }
export interface StudentClass { id: string; code: string; name: string; majorId: string; majorName: string; cohort: string | null; isActive: boolean }

export interface StudentRow {
  id: string;
  studentCode: string;
  fullName: string;
  classId: string;
  className: string;
  cohort: string | null;
  majorName: string;
  facultyName: string | null;
  email: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  gender: Gender | null;
  accountStatus: UserStatus;
}
export interface StudentDetail extends StudentRow { enrollments: EnrollmentRow[] }
export interface LecturerRow {
  id: string;
  lecturerCode: string;
  academicTitle: string | null;
  fullName: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  groupCount: number;
  accountStatus: UserStatus;
}
export interface MentorRow {
  id: string;
  fullName: string;
  position: string | null;
  hostSchoolId: string;
  hostSchoolName: string;
  email: string | null;
  phone: string | null;
  accountStatus: UserStatus;
}

export interface HostSchoolRow {
  id: string;
  code: string;
  name: string;
  address: string;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  receptionConditions: string | null;
  isActive: boolean;
  planCount: number;
}
export interface HostSchoolDetail extends HostSchoolRow {
  history: { planId: string; planCode: string; planName: string; quota: number; placed: number; status: ReceptionStatus }[];
  mentors: MentorRow[];
}

export interface PlanRow {
  id: string;
  code: string;
  name: string;
  academicYearId: string;
  academicYear: string;
  semester: Semester | null;
  startDate: string;
  endDate: string;
  status: PlanStatus;
  /** Confirmed schools and groups, as far as the reader may see them. */
  schoolCount: number;
  groupCount: number;
}
export interface PlanDetail extends PlanRow {
  objectives: string | null;
  content: string | null;
  submittedBy: Ref | null;
  approvedBy: Ref | null;
}
export interface PlanHistoryRow { id: string; fromStatus: PlanStatus | null; toStatus: PlanStatus; actor: string; comment: string | null; at: string }
export interface Criterion { id: string; evaluatorKind: SupervisorKind; name: string; maxScore: number }
export interface GradeLevel { id: string; label: string; minScore: number; isPassing: boolean }
export interface EvaluationConfig {
  lecturerWeight: number | null;
  mentorWeight: number | null;
  criteria: Criterion[];
  gradeLevels: GradeLevel[];
}
export interface Requirement {
  id: string;
  title: string;
  description: string | null;
  dueAt: string;
  isMandatory: boolean;
  reviewerKind: SupervisorKind;
}
/** Blocking items stop the next step; warnings do not. */
export interface Readiness { blocking: string[]; warnings: string[] }

export interface PlanSchoolRow {
  hostSchoolId: string;
  code: string;
  name: string;
  address: string;
  quota: number;
  placed: number;
  remaining: number;
  status: ReceptionStatus;
  note: string | null;
}

export interface EnrollmentRow {
  id: string;
  planId: string;
  planName: string;
  studentId: string;
  studentCode: string;
  fullName: string;
  className: string;
  cohort: string | null;
  majorName: string;
  groupId: string | null;
  groupName: string | null;
  hostSchoolName: string | null;
  status: EnrollmentStatus;
  display: EnrollmentDisplay;
}
export interface EnrollmentDetail extends EnrollmentRow {
  phone: string | null;
  email: string | null;
  dateOfBirth: string | null;
  lecturerName: string | null;
  mentorName: string | null;
  withdrawalReason: string | null;
  attendance: { activityId: string; code: string; title: string; startAt: string; display: ActivityDisplay; status: AttendanceStatus | null }[];
}

export interface GroupRow {
  id: string;
  planId: string;
  name: string;
  delegationId: string;
  delegationCode: string;
  hostSchoolId: string;
  hostSchoolName: string;
  studentCount: number;
  lecturerId: string | null;
  lecturerName: string | null;
  mentorId: string | null;
  mentorName: string | null;
}
export interface GroupDetail extends GroupRow {
  members: { enrollmentId: string; studentCode: string; fullName: string; className: string; phone: string | null; display: EnrollmentDisplay }[];
}
export interface DelegationRow {
  id: string;
  code: string;
  hostSchoolId: string;
  hostSchoolName: string;
  quota: number;
  placed: number;
  groups: GroupRow[];
}

export interface ActivityRow {
  id: string;
  code: string;
  planId: string;
  groupId: string;
  groupName: string;
  title: string;
  description: string | null;
  location: string | null;
  startAt: string;
  endAt: string;
  status: ActivityStatus;
  display: ActivityDisplay;
  cancelReason: string | null;
  attendanceDone: number;
  attendanceTotal: number;
  /** The signed-in student's own part in this activity. Null for everyone else. */
  mine: { status: AttendanceStatus | null; checkedInAt: string | null; canCheckIn: boolean } | null;
  /** `open` counts what the reader still has to do: hand in (student) or review (the side that gave it). */
  homework: { total: number; open: number };
}
export interface AttendanceRow {
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  status: AttendanceStatus | null;
  note: string | null;
  /** When this mark was last written. Sent back as `seenAt`, so nobody overwrites a mark they have not seen. */
  recordedAt: string | null;
  /** When the student said "I am here". It is a hint for the supervisor, not a mark. */
  checkedInAt: string | null;
}

export interface JournalRow {
  id: string;
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  groupName: string | null;
  /** 1 for the calendar week in which the placement starts. */
  week: number;
  /** The Monday, as YYYY-MM-DD. */
  weekStart: string;
  /** Without formatting and pictures. */
  contentText: string;
  reflection: string | null;
  status: JournalStatus;
  submittedAt: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewComment: string | null;
  checkedBy: string | null;
  checkedAt: string | null;
  checkedComment: string | null;
  /** The student may still change and hand in this entry. */
  canEdit: boolean;
  canConfirm: boolean;
  canReturn: boolean;
  canCheck: boolean;
}
export interface JournalDetail extends JournalRow {
  /** Cleaned HTML, with the pictures inside. */
  content: string;
}

export interface DocumentRow {
  id: string;
  category: DocumentCategory;
  title: string;
  description: string | null;
  groupId: string | null;
  groupName: string | null;
  requirementTitle: string | null;
  originalName: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
  canRemove: boolean;
}

/** STUDENT: the student, both supervisors and the office. GROUP: without the students. */
export type ThreadKind = 'STUDENT' | 'GROUP';
export interface ThreadRow {
  id: string;
  kind: ThreadKind;
  title: string;
  subtitle: string;
  lastMessage: string | null;
  lastAt: string | null;
  unread: number;
}
export interface MessageRow { id: string; authorName: string; authorRole: Role; content: string; at: string; isMine: boolean }
export interface Thread { id: string; planId: string; kind: ThreadKind; title: string; canWrite: boolean; data: MessageRow[] }

export interface DirectiveRow {
  id: string;
  kind: DirectiveKind;
  content: string;
  author: string;
  at: string;
  answer: string | null;
  answeredBy: string | null;
  answeredAt: string | null;
}

export interface EvidenceRow {
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  groupName: string | null;
  requirementId: string;
  requirementTitle: string;
  isMandatory: boolean;
  reviewerKind: SupervisorKind;
  dueAt: string;
  status: EvidenceStatus;
  submissionId: string | null;
  submittedAt: string | null;
  isLate: boolean;
  /** The lecturer no longer takes files for this item from this student's group. */
  isClosed: boolean;
  canReview: boolean;
}
/** One item for one group of the lecturer. `closedAt` is empty while files are taken. */
export interface ClosureRow {
  groupId: string;
  groupName: string;
  requirementId: string;
  requirementTitle: string;
  dueAt: string;
  handedIn: number;
  students: number;
  closedAt: string | null;
  closedBy: string | null;
}
export interface SubmissionFile { id: string; originalName: string; sizeBytes: number; mimeType: string }
export interface Submission {
  id: string;
  requirementId: string;
  attemptNo: number;
  status: SubmissionStatus;
  note: string | null;
  submittedAt: string;
  isLate: boolean;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewComment: string | null;
  files: SubmissionFile[];
}
export interface HomeworkAttempt extends Omit<Submission, 'requirementId'> { linkUrl: string | null }
export interface HomeworkRow {
  id: string;
  title: string;
  instructions: string | null;
  linkUrl: string | null;
  file: { originalName: string; sizeBytes: number } | null;
  dueAt: string;
  givenBy: SupervisorKind;
  author: string;
  handedIn: number;
  waiting: number;
  students: number;
  canManage: boolean;
  hasSubmissions: boolean;
  /** The signed-in student's own work. Null for everyone else. `blockedReason` is empty when they can hand in. */
  mine: { status: EvidenceStatus; blockedReason: string | null; attempts: HomeworkAttempt[] } | null;
}
export interface HomeworkStudentRow {
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  status: EvidenceStatus;
  canReview: boolean;
  /** Moved to another group after handing in. The work is still reviewed here, but cannot be handed in again. */
  hasLeft: boolean;
  attempts: HomeworkAttempt[];
}
export type HomeworkState = 'COMPLETE' | 'MISSING' | 'PENDING' | 'NONE';
/** One student over a whole academic year. Work of cancelled sessions is left out. */
export interface HomeworkStatRow {
  id: string;
  studentCode: string;
  fullName: string;
  groupNames: string;
  given: number;
  handedIn: number;
  late: number;
  /** Past the due date and not handed in, or sent back and not handed in again. */
  missing: number;
  missingTitles: string[];
  pending: number;
  state: HomeworkState;
}
export interface HomeworkStats extends Paged<HomeworkStatRow> { academicYearId: string | null; years: Ref[]; counts: Record<string, number> }
export interface EvidenceItem extends Requirement {
  current: EvidenceStatus;
  canSubmit: boolean;
  canReview: boolean;
  /** Why this student cannot hand the item in. Empty when they can, or when the reader is not the student. */
  blockedReason: string | null;
  isClosed: boolean;
  /** The forms this item has to follow. */
  templates: { id: string; title: string; originalName: string }[];
  attempts: Submission[];
}

export interface FeedbackRow {
  id: string;
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  groupName: string | null;
  activityId: string | null;
  activityTitle: string | null;
  authorId: string;
  authorName: string;
  authorKind: SupervisorKind;
  content: string;
  status: FeedbackStatus;
  updatedAt: string;
}

export interface EvaluationRow {
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  groupName: string | null;
  status: EvaluationDisplay;
  totalScore: number | null;
  /** Criterion id to score. */
  scores: Record<string, number | null>;
  comment: string | null;
  /** Changes with every save of the form. Null when there is no form yet. */
  version: string | null;
  canEdit: boolean;
  state: ScoreState;
  /** For the lecturer only. A mentor never receives the other score or the result. */
  overall: ScoreOverall | null;
}
export interface ScoreOverall {
  mentor: ScoreSide;
  finalScore: number | null;
  letter: string | null;
  gradeLabel: string | null;
  holdReason: string | null;
  /** WAITING holds publishing back. MISSING makes the outcome "not completed". */
  evidence: 'COMPLETE' | 'WAITING' | 'MISSING';
}
/** The score and comment stay hidden from the lecturer until their own form is in. */
export interface ScoreSide { status: EvaluationDisplay; score: number | null; comment: string | null }
/** The whole gradebook of one side, with the criteria that head its columns. */
export interface EvaluationBoard extends Paged<EvaluationRow> { criteria: Criterion[]; lecturerWeight: number; mentorWeight: number }
export interface EvaluationForm {
  enrollmentId: string;
  planId: string;
  studentCode: string;
  fullName: string;
  groupName: string | null;
  evaluatorKind: SupervisorKind;
  status: EvaluationDisplay;
  criteria: (Criterion & { score: number | null })[];
  totalScore: number | null;
  comment: string | null;
  version: string | null;
  submittedAt: string | null;
  canEdit: boolean;
  missingEvidence: string[];
  /** The school's side, for the lecturer only. */
  mentor: ScoreSide | null;
}
export interface ResultRow {
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  groupName: string | null;
  lecturerForm: { id: string | null; status: EvaluationDisplay; score: number | null };
  mentorForm: { id: string | null; status: EvaluationDisplay; score: number | null };
  finalScore: number | null;
  /** From A+ to F. */
  letter: string | null;
  /** On the 4-point scale, taken from the letter. */
  point: number | null;
  gradeLabel: string | null;
  status: ResultStatus | 'NONE';
  holdReason: string | null;
  /** WAITING holds publishing back. MISSING makes the outcome "not completed". */
  evidence: 'COMPLETE' | 'WAITING' | 'MISSING';
  /** Titles of the mandatory items that are not confirmed. */
  missingEvidence: string[];
}
export interface Result {
  lecturerScore: number | null;
  mentorScore: number | null;
  lecturerWeight: number;
  mentorWeight: number;
  finalScore: number;
  /** From A+ to F. */
  letter: string;
  /** On the 4-point scale, taken from the letter. */
  point: number;
  gradeLabel: string;
  isPassing: boolean;
  outcome: EnrollmentStatus;
  missingEvidence: string[];
  status: ResultStatus;
  publishedAt: string | null;
}
/** A published result that was taken back later. */
export interface ResultVersion {
  id: string;
  lecturerScore: number | null;
  mentorScore: number | null;
  finalScore: number;
  letter: string;
  gradeLabel: string;
  outcome: EnrollmentStatus;
  publishedAt: string;
  reopenedAt: string;
  reopenedBy: string;
  reason: string;
}
/** `history` has the newest version first and is filled for the office only. */
export interface StudentResult { result: Result | null; history: ResultVersion[] }

export interface InboxRow { id: string; code: string; title: string; content: string; sender: string; sentAt: string; readAt: string | null; page: string | null; query: Record<string, string> }
export interface NotificationRow {
  id: string;
  code: string;
  title: string;
  content: string;
  targetRole: Role | null;
  targetPlanId: string | null;
  targetGroupId: string | null;
  audience: string;
  status: NotificationStatus;
  createdAt: string;
  sentAt: string | null;
  recipientCount: number;
  readCount: number;
}

export interface Metric { key: string; label: string; done: number; total: number }
/** One thing the signed-in person can open from the front page. */
export interface DashboardTask {
  title: string;
  /** Already translated when it is a rule. A person's own words when detailKind is comment. */
  detail: string;
  detailKind: '' | 'block' | 'comment';
  at: string | null;
  badge: string | null;
  badgeKind: 'evidence' | 'activity' | 'plan' | null;
  page: string;
  query: Record<string, string>;
}
/** An activity on the student's own group calendar, with the mark recorded for that student. */
export interface DashboardEvent {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  place: string | null;
  attendance: AttendanceStatus | null;
}
export interface Dashboard {
  stats: { icon: string; label: string; value: string; hint: string }[];
  recent: { text: string; at: string; source: string; page: string | null; query: Record<string, string> }[];
  quick: { page: string; title: string; hint: string }[];
  progress: Metric[];
  tasks: DashboardTask[];
  agenda: DashboardEvent[];
}
export interface ReportSummary {
  students: number;
  schools: number;
  groups: number;
  progress: Metric[];
  grades: { label: string; count: number }[];
}
export interface ReportBreakdownRow {
  id: string;
  name: string;
  sub: string;
  students: number;
  quota: number | null;
  evidence: Metric;
  activities: Metric;
  journals: Metric;
  results: Metric;
}

export type CompareBy = 'cohort' | 'major' | 'faculty' | 'school' | 'plan';
/** Figures of one cohort, major, faculty, school or plan. Only published results count. */
export interface CompareRow {
  id: string;
  name: string;
  students: number;
  /** Students with a published result. */
  graded: number;
  completed: number;
  averageScore: number | null;
  evidenceDone: number;
  evidenceTotal: number;
  grades: { label: string; count: number }[];
}
export interface CompareReport { plans: number; schools: number; total: CompareRow; data: CompareRow[] }
/** One student in one plan. Scores are null until the result is published. */
export interface ScoreRow {
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  className: string;
  cohort: string | null;
  majorName: string;
  planCode: string;
  lecturerScore: number | null;
  mentorScore: number | null;
  finalScore: number | null;
  letter: string | null;
  point: number | null;
  gradeLabel: string | null;
}
export interface ScoreSummary { students: number; graded: number; averageScore: number | null; averagePoint: number | null; letters: { label: string; count: number }[] }
/** `cohort` is NONE for classes without one. */
export interface CohortScores extends ScoreSummary { cohort: string }
/** `summary` covers the chosen cohort. Neither it nor `cohorts` follows the search or the letter. */
export interface ScoreBoard extends Paged<ScoreRow> { scale: { label: string; minScore: number; point: number }[]; cohorts: CohortScores[]; summary: ScoreSummary }

export const siteCriteria = ['LOOK', 'LAYOUT', 'EASE', 'FIT', 'CLEAR', 'FLOW', 'SPEED', 'STABLE', 'ACCURATE', 'TIME', 'EFFECT', 'REUSE'] as const;
export type SiteCriterion = (typeof siteCriteria)[number];
export interface SiteCriterionScore { criterion: SiteCriterion; stars: number }

/** The signed-in account's current rating. `stars` is overall satisfaction, from 1 to 5. */
export interface SiteRating {
  stars: number;
  average: number;
  scores: SiteCriterionScore[];
  comment: string | null;
  role: Role;
  updatedAt: string;
}
export interface SiteRatingRow extends SiteRating {
  id: string;
  fullName: string;
  username: string;
}
export interface SiteRatingSummary {
  count: number;
  /** Average of overall satisfaction. */
  average: number | null;
  /** Share of overall ratings of 4 or 5 stars, as a percent. */
  satisfaction: number | null;
  /** How many ratings include a written comment. */
  comments: number;
  /** How many ratings fall in each overall star, from 1 to 5. */
  stars: [number, number, number, number, number];
  /** How many ratings each role sent, and their average overall satisfaction. Roles without a rating are left out. */
  roles: { role: Role; count: number; average: number }[];
  /** `stars` counts the scores from 1 to 5 given to the criterion. */
  criteria: { criterion: SiteCriterion; average: number | null; stars: [number, number, number, number, number] }[];
}
export interface SiteRatingList extends Paged<SiteRatingRow> {
  summary: SiteRatingSummary;
  /** People who rated, out of every account. Super administrators are left out, and filters do not apply. */
  participation: {
    rated: number;
    total: number;
    /** The same for the people who hold each role. Someone with two roles counts in both. Roles nobody holds are left out. */
    roles: { role: Role; rated: number; total: number }[];
  };
}
