import { HubDataset, Student, Subject, Week } from "@/types";

export interface SeedStudentProfile {
  last_name: string;
  first_name: string;
  birth_date: string; // YYYY-MM-DD
  /** Legacy first-name alias used before last names were added (for safe matching) */
  legacy_name: string;
}

export const INITIAL_STUDENT_PROFILES: SeedStudentProfile[] = [
  { last_name: "Abdurashidova", first_name: "Charos", birth_date: "2014-01-30", legacy_name: "Charos" },
  { last_name: "Akhmedov", first_name: "Oybek", birth_date: "2013-08-31", legacy_name: "Oybek" },
  { last_name: "Alimjanov", first_name: "Zubayr", birth_date: "2013-08-05", legacy_name: "Zubayr" },
  { last_name: "Bakhtiyorov", first_name: "Yahyo", birth_date: "2014-06-17", legacy_name: "Yahyo" },
  { last_name: "Gayratkhodjaev", first_name: "Akbarkhuja", birth_date: "2013-11-18", legacy_name: "Akbarhoja" },
  { last_name: "Hayat", first_name: "Sofiya", birth_date: "2013-12-31", legacy_name: "Sofiya" },
  { last_name: "Ikramov", first_name: "Muhammadali", birth_date: "2013-11-28", legacy_name: "Muhammadali" },
  { last_name: "Iskandarov", first_name: "Azam", birth_date: "2013-12-20", legacy_name: "Azam" },
  { last_name: "Ismailov", first_name: "Jahongir", birth_date: "2013-08-05", legacy_name: "Jahongir" },
  { last_name: "Khikmatova", first_name: "Yasmin", birth_date: "2014-04-07", legacy_name: "Yasmin" },
  { last_name: "Mert", first_name: "Emirhan", birth_date: "2013-12-10", legacy_name: "Emirhan" },
  { last_name: "Mokhirov", first_name: "Ansoriddin", birth_date: "2013-08-15", legacy_name: "Ansor" },
  { last_name: "Mukhammedova", first_name: "Diyora", birth_date: "2013-11-20", legacy_name: "Diyora" },
  { last_name: "Parpiboeva", first_name: "E'zoza", birth_date: "2014-04-07", legacy_name: "E'zoza" },
  { last_name: "Ravshanbekov", first_name: "Abdulqahhor", birth_date: "2013-10-01", legacy_name: "Abdulqahhor" },
  { last_name: "Shomansurov", first_name: "Javhar", birth_date: "2013-05-17", legacy_name: "Javhar" },
  { last_name: "Tokhirjonova", first_name: "Fazliya", birth_date: "2013-06-14", legacy_name: "Fazliya" },
  { last_name: "Uzokov", first_name: "Saidakbar", birth_date: "2014-06-23", legacy_name: "Saidakbar" },
  { last_name: "Zokirov", first_name: "Abdulazim", birth_date: "2013-05-25", legacy_name: "Abdulazim" },
  { last_name: "Zokirov", first_name: "Abdulmajid", birth_date: "2013-08-07", legacy_name: "Abdulmajid" },
];

export const INITIAL_STUDENT_NAMES = INITIAL_STUDENT_PROFILES.map(
  (p) => `${p.last_name} ${p.first_name}`
);

export function getSeedPreviewDataset(errorMessage?: string): HubDataset {
  const nowIso = new Date().toISOString();
  const todayStr = nowIso.slice(0, 10);

  const students: Student[] = INITIAL_STUDENT_PROFILES.map((profile, idx) => ({
    id: `student-${idx + 1}`,
    name: `${profile.last_name} ${profile.first_name}`,
    first_name: profile.first_name,
    last_name: profile.last_name,
    birth_date: profile.birth_date,
    is_active: true,
    created_at: nowIso,
  }));

  const subjects: Subject[] = [
    {
      id: "sub-math",
      name: "Mathematics",
      award_title: "Math Master",
      is_duty_category: false,
      is_hidden: false,
      sort_order: 1,
      created_at: nowIso,
    },
    {
      id: "sub-sci",
      name: "Science",
      award_title: "Science Explorer",
      is_duty_category: false,
      is_hidden: false,
      sort_order: 2,
      created_at: nowIso,
    },
    {
      id: "sub-eng",
      name: "English Language & Literature",
      award_title: "English Star",
      is_duty_category: false,
      is_hidden: false,
      sort_order: 3,
      created_at: nowIso,
    },
    {
      id: "sub-des",
      name: "Design & IT",
      award_title: "Design Innovator",
      is_duty_category: false,
      is_hidden: false,
      sort_order: 4,
      created_at: nowIso,
    },
    {
      id: "sub-ins",
      name: "Individuals & Societies",
      award_title: "Global Scholar",
      is_duty_category: false,
      is_hidden: false,
      sort_order: 5,
      created_at: nowIso,
    },
    {
      id: "sub-lan",
      name: "Languages (Russian / Uzbek)",
      award_title: "Language Laureate",
      is_duty_category: false,
      is_hidden: false,
      sort_order: 6,
      created_at: nowIso,
    },
    {
      id: "sub-duty",
      name: "Class Duty & Teamwork",
      award_title: "Responsibility Champion",
      is_duty_category: true,
      is_hidden: false,
      sort_order: 7,
      created_at: nowIso,
    },
  ];

  const weeks: Week[] = [
    {
      id: "week-1",
      week_number: 1,
      name: "Week 1",
      start_date: todayStr,
      end_date: todayStr,
      is_active: true,
      created_at: nowIso,
    },
  ];

  return {
    students,
    subjects,
    weeks,
    pointLogs: [],
    schedules: [],
    isConfigured: false,
    errorMessage,
  };
}
