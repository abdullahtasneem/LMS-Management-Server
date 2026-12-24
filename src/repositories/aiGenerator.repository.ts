/**
 * AI Question & Lesson Plan Generator Repository
 * Stores generated examination question papers and lesson plans.
 * Supports Prisma with zero-dependency offline fallback.
 */

const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const SEED_GENERATIONS = [
  {
    id: 'ai-gen-sch-001',
    tenantId: 'ten-school-001',
    type: 'QUESTION_PAPER',
    title: 'নবম শ্রেণি - উচ্চতর গণিত অর্ধবার্ষিক পরীক্ষা ২০২৬ (সৃজনশীল প্রশ্ন)',
    classLevel: 'Class 9',
    subject: 'Higher Math',
    chapterTopic: 'তৃতীয় অধ্যায়: জ্যামিতি ও পিথাগোরাসের উপপাদ্য',
    questionCategory: 'CQ',
    curriculum: 'NCTB_BANGLA',
    difficulty: 'MEDIUM',
    totalMarks: 50,
    durationMinutes: 120,
    promptUsed: 'Generate 5 creative questions for Class 9 Higher Math Chapter 3 geometry with stimulus, a, b, c, d parts.',
    generatedContent: {
      instituteName: 'রাইজএক্স মডেল স্কুল অ্যান্ড কলেজ',
      examTitle: 'অর্ধবার্ষিক মূল্যায়ন পরীক্ষা ২০২৬',
      subjectName: 'উচ্চতর গণিত (তত্ত্বীয়)',
      classLevel: 'নবম শ্রেণি',
      timeAllowed: '২ ঘণ্টা',
      totalMarks: 50,
      instructions: 'প্রতিটি প্রশ্নের মান সমান। ডান পাশের সংখ্যা প্রশ্নের পূর্ণমান জ্ঞাপক।',
      questions: [
        {
          questionNo: 1,
          stimulus: '∆ABC একটি সমকোণী ত্রিভুজ যার ∠B = ৯০° এবং AB = c, BC = a, AC = b। D বিন্দুটি AC এর মধ্যবিন্দু।',
          parts: [
            { label: 'ক', marks: 1, text: 'পীথাগোরাসের উপপাদ্যের মূল বিবৃতিটি লেখ।' },
            { label: 'খ', marks: 2, text: 'প্রমাণ কর যে, BD = 1/2 AC।' },
            { label: 'গ', marks: 3, text: 'যদি a = 6 সেমি এবং c = 8 সেমি হয়, তবে ত্রিভুজটির পরিবৃত্তের ক্ষেত্রফল নির্ণয় কর।' },
            { label: 'ঘ', marks: 4, text: 'ভেক্টরের সাহায্যে দেখাও যে, D বিন্দুকে কেন্দ্র করে বৃত্ত অঙ্কন করলে তা B বিন্দু দিয়ে অতিক্রম করবে।' },
          ],
        },
        {
          questionNo: 2,
          stimulus: 'P(x) = 2x³ - 5x² + x + 2 একটি বহুপদী। Q(x) = x - 2 এর একটি উৎপাদক।',
          parts: [
            { label: 'ক', marks: 1, text: 'ভাগশেষ উপপাদ্যটি বিবৃত কর।' },
            { label: 'খ', marks: 2, text: 'দেখাও যে, (x - 2) হলো P(x) এর একটি উৎপাদক।' },
            { label: 'গ', marks: 3, text: 'P(x) কে পূর্ণ উৎপাদকে বিশ্লেষণ কর।' },
            { label: 'ঘ', marks: 4, text: '1/P(x) কে আংশিক ভগ্নাংশে প্রকাশ কর।' },
          ],
        },
      ],
    },
    createdAt: new Date('2026-11-20T10:00:00Z'),
  },
  {
    id: 'ai-gen-sch-002',
    tenantId: 'ten-school-001',
    type: 'LESSON_PLAN',
    title: 'পাঠ পরিকল্পনা: পদার্থবিজ্ঞান - গতি ও গতির সমীকরণ',
    classLevel: 'Class 9',
    subject: 'Physics',
    chapterTopic: 'দ্বিতীয় অধ্যায়: গতি (Motion)',
    questionCategory: 'LESSON_PLAN',
    curriculum: 'NCTB_BANGLA',
    difficulty: 'MEDIUM',
    totalMarks: 0,
    durationMinutes: 50,
    promptUsed: 'Generate an interactive 50-minute lesson plan for Class 9 Physics Motion equations.',
    generatedContent: {
      lessonTopic: 'গতির সমীকরণ প্রতিপাদন (v = u + at, s = ut + 1/2at²)',
      grade: 'নবম শ্রেণি (বিজ্ঞান শাখা)',
      time: '৫০ মিনিট',
      learningOutcomes: [
        'ত্বরণ ও সুষম ত্বরণের সংজ্ঞা নির্ভুলভাবে বলতে পারবে।',
        'গতির প্রথম ও দ্বিতীয় সমীকরণ প্রতিপাদন করতে পারবে।',
        'দৈনন্দিন জীবনের গতির উদাহরণে সূত্র প্রয়োগ করে গাণিতিক সমস্যা সমাধান করতে পারবে।',
      ],
      materials: ['মাল্টিমিডিয়া প্রজেক্টর', 'গ্রাফ চার্ট', 'স্টপওয়াচ', 'মার্কার ও হোয়াইটবোর্ড'],
      steps: [
        { phase: 'প্রস্তুতি ও পূর্বজ্ঞান যাচাই', duration: '৮ মিনিট', teacherActivity: 'শিক্ষার্থীদের দৈনন্দিন জীবনের চলমান গাড়ির উদাহরণ দিয়ে ত্বরণের ধারণা পর্যালোচনা।', studentActivity: 'শিক্ষার্থীরা প্রশ্নের উত্তর দেবে ও চিন্তা উদ্দীপক আলোচনায় অংশ নেবে।' },
        { phase: 'মূল বিষয় উপস্থাপন', duration: '২০ মিনিট', teacherActivity: 'বোর্ডে v-t গ্রাফ অঙ্কন করে v = u + at এবং s = ut + 1/2at² সমীকরণ দুটি ব্যাখ্যা ও প্রতিপাদন।', studentActivity: 'খাতায় সমীকরণ লিখে ধাপে ধাপে পর্যবেক্ষণ করবে।' },
        { phase: 'দলীয় কাজ / অনুশীলন', duration: '১২ মিনিট', teacherActivity: '৪টি দলে ভাগ করে ২টি প্রয়োগমূলক গাণিতিক সমস্যা সমাধান করতে দেওয়া।', studentActivity: 'দলের সদস্যরা মিলে হিসাব করবে ও বোর্ডে একজন এসে উপস্থাপন করবে।' },
        { phase: 'মূল্যায়ন ও সারসংক্ষেপ', duration: '৭ মিনিট', teacherActivity: 'দ্রুত মৌখিক কুইজ পরিচালনা ও ক্লাসের মূল পয়েন্টগুলো পুনরুল্লেখ।', studentActivity: 'কুইজের উত্তর প্রদান করবে।' },
        { phase: 'বাড়ির কাজ', duration: '৩ মিনিট', teacherActivity: 'পাঠ্যবইয়ের ৩টি সৃজনশীল গাণিতিক সমস্যা ডায়েরিতে লিখে দেওয়া।', studentActivity: 'ডায়েরিতে বাড়ির কাজ লিখে নেবে।' },
      ],
    },
    createdAt: new Date('2026-11-22T14:30:00Z'),
  },
];

class AiGeneratorRepository {
  async listGenerations(tenantId, filters = {}) {
    if (process.env.DB_DISABLED === 'true') {
      let list = SEED_GENERATIONS.filter((g) => g.tenantId === tenantId && !g.isArchived);
      if (filters.type) {
        list = list.filter((g) => g.type === filters.type);
      }
      return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    try {
      const where = { tenantId, isArchived: false };
      if (filters.type) where.type = filters.type;
      return await prisma.aiGeneration.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      });
    } catch (err) {
      logger.warn(`Fallback to memory in listGenerations: ${err.message}`);
      return SEED_GENERATIONS.filter((g) => g.tenantId === tenantId);
    }
  }

  async findById(tenantId, id) {
    if (process.env.DB_DISABLED === 'true') {
      return SEED_GENERATIONS.find((g) => g.tenantId === tenantId && g.id === id) || null;
    }

    try {
      return await prisma.aiGeneration.findFirst({
        where: { tenantId, id },
      });
    } catch (err) {
      return SEED_GENERATIONS.find((g) => g.tenantId === tenantId && g.id === id) || null;
    }
  }

  async create(tenantId, data) {
    const item = {
      id: data.id || `ai-gen-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      tenantId,
      type: data.type || 'QUESTION_PAPER',
      title: data.title,
      classLevel: data.classLevel,
      subject: data.subject,
      chapterTopic: data.chapterTopic,
      questionCategory: data.questionCategory || 'CQ',
      curriculum: data.curriculum || 'NCTB_BANGLA',
      difficulty: data.difficulty || 'MEDIUM',
      totalMarks: data.totalMarks || 100,
      durationMinutes: data.durationMinutes || 120,
      promptUsed: data.promptUsed || '',
      generatedContent: data.generatedContent || {},
      formattedHtml: data.formattedHtml || null,
      isArchived: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (process.env.DB_DISABLED === 'true') {
      SEED_GENERATIONS.unshift(item);
      return item;
    }

    try {
      const record = await prisma.aiGeneration.create({
        data: item,
      });
      return record;
    } catch (err) {
      logger.warn(`Prisma create failed, storing in memory: ${err.message}`);
      SEED_GENERATIONS.unshift(item);
      return item;
    }
  }

  async delete(tenantId, id) {
    if (process.env.DB_DISABLED === 'true') {
      const idx = SEED_GENERATIONS.findIndex((g) => g.tenantId === tenantId && g.id === id);
      if (idx !== -1) {
        SEED_GENERATIONS.splice(idx, 1);
        return true;
      }
      return false;
    }

    try {
      await prisma.aiGeneration.deleteMany({
        where: { tenantId, id },
      });
      return true;
    } catch (err) {
      const idx = SEED_GENERATIONS.findIndex((g) => g.tenantId === tenantId && g.id === id);
      if (idx !== -1) SEED_GENERATIONS.splice(idx, 1);
      return true;
    }
  }
}

export default new AiGeneratorRepository();
