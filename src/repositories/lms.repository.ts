/**
 * Mini LMS Repository
 * Manages lecture PDFs, YouTube video lessons, and online assignments & submissions.
 * Supports zero-dependency offline fallback.
 */

const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const SEED_MATERIALS = [
  {
    id: 'lms-mat-001',
    tenantId: 'ten-school-001',
    title: 'পদার্থবিজ্ঞান: কাজ, ক্ষমতা ও শক্তি (লেকচার নোট ও হ্যান্ডআউট)',
    description: 'নবম ও দশম শ্রেণির শিক্ষার্থীদের জন্য ৪র্থ অধ্যায়ের সম্পূর্ণ সূত্রাবলী, সৃজনশীল নমুনা ও গাণিতিক উদাহরণসহ পিডিএফ নোট।',
    materialType: 'PDF_DOCUMENT',
    className: 'Class 9',
    subjectName: 'পদার্থবিজ্ঞান (Physics)',
    fileUrl: '/uploads/materials/physics_ch4_work_energy.pdf',
    youtubeUrl: null,
    dueDate: null,
    maxMarks: null,
    teacherName: 'মোঃ আব্দুল্লাহ আল মামুন (সিনিয়র শিক্ষক)',
    createdAt: new Date('2026-11-18T09:00:00Z'),
    submissions: [],
  },
  {
    id: 'lms-mat-002',
    tenantId: 'ten-school-001',
    title: 'রসায়ন: পর্যায় সারণি ও মৌলের পর্যায়বৃত্ত ধর্ম (ভিডিও ক্লাস)',
    description: 'পর্যায় সারণির ইলেকট্রন বিন্যাসভিত্তিক অবস্থান নির্ণয় ও ধাতব ধর্মের পর্যায়বৃত্ত পরিবর্তন সম্পর্কিত বিস্তারিত ভিডিও ক্লাস।',
    materialType: 'VIDEO_LINK',
    className: 'Class 9',
    subjectName: 'রসায়ন (Chemistry)',
    fileUrl: null,
    youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    dueDate: null,
    maxMarks: null,
    teacherName: 'নাসরিন আক্তার (প্রভাষক, রসায়ন)',
    createdAt: new Date('2026-11-20T11:30:00Z'),
    submissions: [],
  },
  {
    id: 'lms-mat-003',
    tenantId: 'ten-school-001',
    title: 'উচ্চতর গণিত: অ্যাসাইনমেন্ট ১ - ত্রিকোণমিতিক অভেদাবলী প্রমাণ',
    description: 'অনুশীলনী ৮.২ এর ১ থেকে ৫ নম্বর পর্যন্ত গাণিতিক সমস্যার সমাধান খাতায় করে ছবি/পিডিএফ জমা দিতে হবে।',
    materialType: 'ASSIGNMENT',
    className: 'Class 9',
    subjectName: 'উচ্চতর গণিত (Higher Math)',
    fileUrl: '/uploads/materials/hmath_assignment_1.pdf',
    youtubeUrl: null,
    dueDate: new Date('2026-12-05T23:59:59Z'),
    maxMarks: 20,
    teacherName: 'ফারুক আহমেদ (সহকারী প্রধান শিক্ষক)',
    createdAt: new Date('2026-11-22T08:00:00Z'),
    submissions: [
      {
        id: 'sub-001',
        materialId: 'lms-mat-003',
        studentIdCode: 'RMSC-2026-0001',
        studentName: 'তাহমিদুর রহমান',
        submissionText: 'স্যার, আমি ত্রিকোণমিতির সবকটি প্রমাণ সুন্দরভাবে খাতায় সমাধান করে পিডিএফ তৈরি করে জমা দিয়েছি।',
        attachmentUrl: '/uploads/submissions/sub_tahmid_math.pdf',
        status: 'GRADED',
        marksObtained: 19.0,
        teacherFeedback: 'চমৎকার ও পরিষ্কার উপস্থাপন। ৪ নং অংকের বিকল্প নিয়মটি ভালো হয়েছে।',
        submittedAt: new Date('2026-11-23T15:20:00Z'),
        gradedAt: new Date('2026-11-24T10:00:00Z'),
      },
    ],
  },
];

class LmsRepository {
  async listMaterials(tenantId, filters = {}) {
    if (process.env.DB_DISABLED === 'true') {
      let list = SEED_MATERIALS.filter((m) => m.tenantId === tenantId);
      if (filters.materialType) {
        list = list.filter((m) => m.materialType === filters.materialType);
      }
      if (filters.className) {
        list = list.filter((m) => m.className.toLowerCase().includes(filters.className.toLowerCase()));
      }
      return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    try {
      const where = { tenantId };
      if (filters.materialType) where.materialType = filters.materialType;
      if (filters.className) where.className = filters.className;
      return await prisma.lmsCourseMaterial.findMany({
        where,
        include: { submissions: true },
        orderBy: { createdAt: 'desc' },
      });
    } catch (err) {
      logger.warn(`Prisma listMaterials fallback: ${err.message}`);
      return SEED_MATERIALS.filter((m) => m.tenantId === tenantId);
    }
  }

  async findMaterialById(tenantId, id) {
    if (process.env.DB_DISABLED === 'true') {
      return SEED_MATERIALS.find((m) => m.tenantId === tenantId && m.id === id) || null;
    }

    try {
      return await prisma.lmsCourseMaterial.findFirst({
        where: { tenantId, id },
        include: { submissions: true },
      });
    } catch (err) {
      return SEED_MATERIALS.find((m) => m.tenantId === tenantId && m.id === id) || null;
    }
  }

  async createMaterial(tenantId, data) {
    const item = {
      id: data.id || `lms-mat-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      tenantId,
      title: data.title,
      description: data.description || '',
      materialType: data.materialType || 'PDF_DOCUMENT',
      className: data.className || 'All Classes',
      subjectName: data.subjectName || 'General',
      fileUrl: data.fileUrl || null,
      youtubeUrl: data.youtubeUrl || null,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      maxMarks: data.maxMarks ? parseInt(data.maxMarks, 10) : 20,
      teacherName: data.teacherName || 'Class Teacher',
      createdAt: new Date(),
      updatedAt: new Date(),
      submissions: [],
    };

    if (process.env.DB_DISABLED === 'true') {
      SEED_MATERIALS.unshift(item);
      return item;
    }

    try {
      return await prisma.lmsCourseMaterial.create({
        data: item,
        include: { submissions: true },
      });
    } catch (err) {
      logger.warn(`Prisma createMaterial fallback: ${err.message}`);
      SEED_MATERIALS.unshift(item);
      return item;
    }
  }

  async submitAssignment(tenantId, materialId, submissionData) {
    const submission = {
      id: `sub-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      materialId,
      studentIdCode: submissionData.studentIdCode,
      studentName: submissionData.studentName || 'Student',
      submissionText: submissionData.submissionText || '',
      attachmentUrl: submissionData.attachmentUrl || null,
      status: 'SUBMITTED',
      marksObtained: null,
      teacherFeedback: null,
      submittedAt: new Date(),
      gradedAt: null,
    };

    if (process.env.DB_DISABLED === 'true') {
      const mat = SEED_MATERIALS.find((m) => m.tenantId === tenantId && m.id === materialId);
      if (mat) {
        if (!mat.submissions) mat.submissions = [];
        mat.submissions.unshift(submission);
      }
      return submission;
    }

    try {
      return await prisma.lmsSubmission.create({
        data: submission,
      });
    } catch (err) {
      const mat = SEED_MATERIALS.find((m) => m.tenantId === tenantId && m.id === materialId);
      if (mat) {
        if (!mat.submissions) mat.submissions = [];
        mat.submissions.unshift(submission);
      }
      return submission;
    }
  }

  async gradeSubmission(tenantId, submissionId, gradeData) {
    if (process.env.DB_DISABLED === 'true') {
      for (const mat of SEED_MATERIALS) {
        if (mat.tenantId === tenantId && mat.submissions) {
          const sub = mat.submissions.find((s) => s.id === submissionId);
          if (sub) {
            sub.status = 'GRADED';
            sub.marksObtained = parseFloat(gradeData.marksObtained);
            sub.teacherFeedback = gradeData.teacherFeedback || '';
            sub.gradedAt = new Date();
            return sub;
          }
        }
      }
      return null;
    }

    try {
      return await prisma.lmsSubmission.update({
        where: { id: submissionId },
        data: {
          status: 'GRADED',
          marksObtained: parseFloat(gradeData.marksObtained),
          teacherFeedback: gradeData.teacherFeedback || '',
          gradedAt: new Date(),
        },
      });
    } catch (err) {
      for (const mat of SEED_MATERIALS) {
        if (mat.tenantId === tenantId && mat.submissions) {
          const sub = mat.submissions.find((s) => s.id === submissionId);
          if (sub) {
            sub.status = 'GRADED';
            sub.marksObtained = parseFloat(gradeData.marksObtained);
            sub.teacherFeedback = gradeData.teacherFeedback || '';
            sub.gradedAt = new Date();
            return sub;
          }
        }
      }
      return null;
    }
  }
}

export default new LmsRepository();
