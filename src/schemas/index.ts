import { z } from 'zod';

const idPattern = /^[A-Za-z0-9_-]+$/;

export const storedFileMetaSchema = z.object({
  fileId: z.string().max(128).optional(),
  name: z.string().min(1).max(240),
  url: z.string().url().max(1200),
  filePath: z.string().max(500).optional(),
  size: z.number().nonnegative().optional(),
  contentType: z.string().max(120).optional(),
  uploadedAt: z.string().max(64).optional(),
});

export const memberLoginSchema = z.object({
  email: z.string().email('Enter a valid email address.').max(200),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
});

export const passwordResetSchema = z.object({
  email: z.string().email('Enter a valid email address.').max(200),
});

export const classCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required.').max(80),
  code: z
    .string()
    .trim()
    .min(1, 'Category code is required.')
    .max(24)
    .regex(idPattern, 'Use letters, numbers, dashes, or underscores only.'),
  description: z.string().trim().max(500).default(''),
  displayOrder: z.coerce.number().int().min(0).max(9999),
  active: z.boolean().default(true),
});

export const classRecordSchema = z.object({
  name: z.string().trim().min(2, 'Class name is required.').max(120),
  code: z
    .string()
    .trim()
    .min(1, 'Class code is required.')
    .max(32)
    .regex(idPattern, 'Use letters, numbers, dashes, or underscores only.'),
  categoryId: z.string().min(1, 'Select a class category.').max(128),
  description: z.string().trim().max(800).default(''),
  academicYear: z.string().trim().min(4, 'Academic year is required.').max(20),
  coordinatorName: z.string().trim().max(120).default(''),
  assignedAdminUid: z.string().max(128).optional().default(''),
  studentCount: z.coerce.number().int().min(0).max(5000).default(0),
  active: z.boolean().default(true),
});

export const memberFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  memberId: z
    .string()
    .trim()
    .min(2, 'Member ID is required.')
    .max(40)
    .regex(idPattern, 'Use letters, numbers, dashes, or underscores only.'),
  email: z.string().trim().email('Valid email is required.').max(200),
  mobile: z.string().trim().max(32).default(''),
  classId: z.string().max(128).default(''),
  academicYear: z.string().trim().min(4, 'Academic year is required.').max(20),
  status: z.enum(['active', 'inactive']).default('active'),
  joiningDate: z.string().trim().min(4, 'Joining date is required.').max(32),
  temporaryPassword: z.string().max(128).optional().default(''),
});

export const syllabusFormSchema = z.object({
  title: z.string().trim().min(2, 'Syllabus title is required.').max(180),
  code: z
    .string()
    .trim()
    .min(2, 'Syllabus code is required.')
    .max(40)
    .regex(idPattern, 'Use letters, numbers, dashes, or underscores only.'),
  description: z.string().trim().max(2000).default(''),
  classCategoryId: z.string().min(1, 'Select a class category.').max(128),
  classId: z.string().max(128).optional().default(''),
  subject: z.string().trim().min(1, 'Subject is required.').max(120),
  language: z.string().trim().min(1, 'Language is required.').max(60),
  level: z.string().trim().min(1, 'Level is required.').max(60),
  academicYear: z.string().trim().min(4, 'Academic year is required.').max(20),
  syllabusType: z.string().trim().min(1, 'Syllabus type is required.').max(60),
  topicsText: z.string().max(5000).default(''),
  objectivesText: z.string().max(4000).default(''),
  instructions: z.string().trim().max(2000).default(''),
  stockQuantity: z.coerce.number().int().min(0).max(100000).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).max(10000).default(10),
  isVisibleToMembers: z.boolean().default(true),
  publicationStatus: z.enum(['draft', 'published', 'archived']).default('draft'),
});

export const syllabusRequestSchema = z.object({
  syllabusCategory: z.string().trim().min(1, 'Select a syllabus category.').max(80),
  syllabusId: z.string().max(128).optional().default(''),
  syllabusTitle: z.string().trim().min(2, 'Enter or select a syllabus title.').max(180),
  subject: z.string().trim().min(1, 'Select or enter a subject.').max(120),
  language: z.string().trim().min(1, 'Select a language.').max(60),
  level: z.string().trim().min(1, 'Select a level.').max(60),
  academicYear: z.string().trim().min(4, 'Select an academic year.').max(20),
  requestScope: z.enum(['all_students', 'partial_students', 'custom']).default('all_students'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1.').max(500),
  description: z.string().trim().max(2000).default(''),
});

export const helpGuideSchema = z.object({
  title: z.string().trim().min(2, 'Title is required.').max(160),
  category: z.string().trim().min(1, 'Category is required.').max(80),
  summary: z.string().trim().max(400).default(''),
  content: z.string().trim().min(5, 'Guide content is required.').max(10000),
  displayOrder: z.coerce.number().int().min(0).max(9999),
  published: z.boolean().default(true),
});

export const faqSchema = z.object({
  question: z.string().trim().min(4, 'Question is required.').max(300),
  answer: z.string().trim().min(2, 'Answer is required.').max(4000),
  category: z.string().trim().min(1, 'Category is required.').max(80),
  displayOrder: z.coerce.number().int().min(0).max(9999),
  published: z.boolean().default(true),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(2, 'Title is required.').max(160),
  message: z.string().trim().min(2, 'Message is required.').max(1500),
  priority: z.enum(['normal', 'important']).default('normal'),
  published: z.boolean().default(true),
  expiresAt: z.string().max(32).optional().default(''),
});

export const settingsSchema = z.object({
  organizationName: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(240).default(''),
  supportEmail: z.string().trim().email('Enter a valid support email.').max(200),
  supportPhone: z.string().trim().max(40).default(''),
  supportHours: z.string().trim().max(120).default(''),
  defaultAcademicYear: z.string().trim().min(4).max(20),
  requestIdPrefix: z
    .string()
    .trim()
    .min(2)
    .max(12)
    .regex(/^[A-Z0-9]+$/, 'Use uppercase letters and numbers only.'),
  allowMembersWithoutClass: z.boolean().default(false),
});
