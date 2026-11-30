/**
 * RizeX Multi-Tenant SaaS - Application Constants
 */

const INSTITUTE_TYPES = {
  SCHOOL: 'SCHOOL',
  KINDERGARTEN_HIGH_SCHOOL: 'KINDERGARTEN_HIGH_SCHOOL',
  COLLEGE: 'COLLEGE',
  ALIA_MADRASA: 'ALIA_MADRASA',
  QAWMI_MADRASA: 'QAWMI_MADRASA',
  UNIVERSITY: 'UNIVERSITY',
};

const INSTITUTE_METADATA = {
  SCHOOL: {
    code: 'SCHOOL',
    nameEn: 'Kindergarten & High School',
    nameBn: 'কিন্ডারগার্টেন ও মাধ্যমিক বিদ্যালয়',
    curriculum: 'NCTB (National Curriculum and Textbook Board)',
    gradingSystem: 'GPA 5.0 (A+, A, A-, B, C, D, F)',
    colorBadge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
    icon: 'school',
    levels: ['Play', 'Nursery', 'KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'],
    shifts: ['Morning', 'Day'],
    versions: ['Bangla Version', 'English Version'],
    terms: {
      class: 'Class',
      classBn: 'শ্রেণি',
      section: 'Section',
      sectionBn: 'শাখা',
      subject: 'Subject',
      subjectBn: 'পাঠ্য বিষয়',
      teacher: 'Teacher',
      teacherBn: 'শিক্ষক / শিক্ষিকা',
      student: 'Student',
      studentBn: 'ছাত্র / ছাত্রী',
      exam: 'Term / Annual Exam',
      examBn: 'সাময়িক ও বার্ষিক পরীক্ষা',
      grading: 'NCTB GPA 5.0',
      gradingBn: 'জিপিএ ৫.০ স্কেল'
    }
  },
  KINDERGARTEN_HIGH_SCHOOL: {
    code: 'KINDERGARTEN_HIGH_SCHOOL',
    nameEn: 'Kindergarten & High School',
    nameBn: 'কিন্ডারগার্টেন ও মাধ্যমিক বিদ্যালয়',
    curriculum: 'NCTB (National Curriculum and Textbook Board)',
    gradingSystem: 'GPA 5.0 (A+, A, A-, B, C, D, F)',
    colorBadge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
    icon: 'school',
    levels: ['Play', 'Nursery', 'KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'],
    shifts: ['Morning', 'Day'],
    versions: ['Bangla Version', 'English Version'],
    terms: {
      class: 'Class',
      classBn: 'শ্রেণি',
      section: 'Section',
      sectionBn: 'শাখা',
      subject: 'Subject',
      subjectBn: 'পাঠ্য বিষয়',
      teacher: 'Teacher',
      teacherBn: 'শিক্ষক / শিক্ষিকা',
      student: 'Student',
      studentBn: 'ছাত্র / ছাত্রী',
      exam: 'Term / Annual Exam',
      examBn: 'সাময়িক ও বার্ষিক পরীক্ষা',
      grading: 'NCTB GPA 5.0',
      gradingBn: 'জিপিএ ৫.০ স্কেল'
    }
  },
  COLLEGE: {
    code: 'COLLEGE',
    nameEn: 'College & Higher Secondary',
    nameBn: 'কলেজ ও উচ্চ মাধ্যমিক প্রতিষ্ঠান',
    curriculum: 'NCTB Higher Secondary',
    gradingSystem: 'HSC GPA 5.0 + 4th Subject Bonus',
    colorBadge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300 dark:border-blue-700',
    icon: 'academic-cap',
    levels: ['HSC 1st Year (XI)', 'HSC 2nd Year (XII)', 'Degree / Honours (Optional)'],
    groups: ['Science (বিজ্ঞান)', 'Humanities (মানবিক)', 'Business Studies (ব্যবসায় শিক্ষা)'],
    shifts: ['Morning', 'Day'],
    terms: {
      class: 'Academic Year',
      classBn: 'শিক্ষাবর্ষ (একাদশ/দ্বাদশ)',
      section: 'Group / Section',
      sectionBn: 'বিভাগ (বিজ্ঞান/মানবিক/ব্যবসায়) / শাখা',
      subject: 'Paper & Subject',
      subjectBn: 'পত্র ও বিষয়',
      teacher: 'Lecturer / Professor',
      teacherBn: 'প্রভাষক / অধ্যাপক',
      student: 'Student',
      studentBn: 'শিক্ষার্থী',
      exam: 'Terminal / Pre-Test / Test',
      examBn: 'টার্মিনাল / নির্বাচনী পরীক্ষা',
      grading: 'HSC GPA 5.0',
      gradingBn: 'এইচএসসি জিপিএ ৫.০'
    }
  },
  ALIA_MADRASA: {
    code: 'ALIA_MADRASA',
    nameEn: 'Alia Madrasa',
    nameBn: 'আলিয়া মাদ্রাসা',
    curriculum: 'Bangladesh Madrasa Education Board (BMEB)',
    gradingSystem: 'Dakhil / Alim GPA 5.0 System',
    colorBadge: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 border-teal-300 dark:border-teal-700',
    icon: 'book-open',
    levels: ['Ibtedayi (1-5)', 'Dakhil (6-10)', 'Alim (11-12)', 'Fazil', 'Kamil'],
    streams: ['General Stream (সাধারণ বিভাগ)', 'Muzabbid / Hifz Stream (মুজাব্বিদ বিভাগ)', 'Science Stream (বিজ্ঞান বিভাগ)'],
    terms: {
      class: 'Class / Marhala',
      classBn: 'শ্রেণি / মারহালা (ইবতেদায়ী/দাখিল/আলিম)',
      section: 'Branch / Stream',
      sectionBn: 'শাখা / বিভাগ',
      subject: 'Kitab & Subject',
      subjectBn: 'কিতাব ও পাঠ্য বিষয়',
      teacher: 'Ustad / Teacher',
      teacherBn: 'উস্তাদ / শিক্ষক',
      student: 'Talib-e-Ilm / Student',
      studentBn: 'তালিবুল ইলম / শিক্ষার্থী',
      exam: 'Dakhil/Alim & Terminal Exam',
      examBn: 'দাখিল/আলিম ও সাময়িক পরীক্ষা',
      grading: 'Madrasa Board GPA',
      gradingBn: 'মাদ্রাসা বোর্ড জিপিএ'
    }
  },
  QAWMI_MADRASA: {
    code: 'QAWMI_MADRASA',
    nameEn: 'Qawmi Madrasa',
    nameBn: 'কওমি মাদ্রাসা',
    curriculum: 'Al-Haiatul Ulya / Befaqul Madarisil Arabia',
    gradingSystem: 'Mumtaz (ممتاز), Jayyid Jiddan (جيد جدا), Jayyid (جيد), Maqbool (مقبول), Rasib/Daif (راسب)',
    colorBadge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300 dark:border-amber-700',
    icon: 'sparkles',
    levels: [
      'Nazera (নাজেরা)',
      'Hifzul Quran (হিফজুল কুরআন)',
      'Ibtidaiyah / Primary (ইবতিদায়্যাহ)',
      'Mutawassitah / Middle (মুতাওয়াসসিতাহ)',
      'Sanawiyah Ammah / Secondary (সানাবিয়্যাহ আম্মাহ)',
      'Sanawiyah Khasah / Higher Secondary (সানাবিয়্যাহ খাসসাহ)',
      'Fazilat / Graduate (ফযীলত)',
      'Takmil / Dawra-e-Hadith (তাকমীল / দাওরায়ে হাদীস)',
      'Ifta / Specialization (ফতওয়া / উলূমুল হাদীস)'
    ],
    hifzComponents: ['Sabaq (নতুন পড়া)', 'Sabqi/Amokhta (পেছনের পড়া)', 'Manzil (দূরবর্তী রিভিশন)'],
    terms: {
      class: 'Jamat / Marhala',
      classBn: 'জামাত / মারহালা',
      section: 'Darja / Branch',
      sectionBn: 'দরজা / শাখা',
      subject: 'Darsi Kitab',
      subjectBn: 'দরসি কিতাব',
      teacher: 'Ustad / Muallim',
      teacherBn: 'উস্তাদ / মুয়াল্লিম',
      student: 'Talib-e-Ilm',
      studentBn: 'তালিবুল ইলম',
      exam: 'Imtihan / Befaq Exam',
      examBn: 'ইমতিহান / বেফাক পরীক্ষা',
      grading: 'Befaq Grading (Mumtaz/Jayyid)',
      gradingBn: 'মুমতাজ/জায়্যিদ জিদ্দান/মাকবুল'
    }
  },
  UNIVERSITY: {
    code: 'UNIVERSITY',
    nameEn: 'University & Higher Academia',
    nameBn: 'বিশ্ববিদ্যালয় ও উচ্চশিক্ষা প্রতিষ্ঠান',
    curriculum: 'UGC Bangladesh (University Grants Commission) OBE System',
    gradingSystem: 'CGPA 4.00 Scale (A+, A, A-, B+, B, B-, C+, C, D, F)',
    colorBadge: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border-purple-300 dark:border-purple-700',
    icon: 'mortarboard',
    departments: ['Computer Science & Engineering (CSE)', 'Electrical & Electronic Engineering (EEE)', 'Business Administration (BBA)', 'English & Modern Languages', 'Law & Justice'],
    levels: ['1st Year 1st Sem', '1st Year 2nd Sem', '2nd Year 1st Sem', '2nd Year 2nd Sem', '3rd Year 1st Sem', '3rd Year 2nd Sem', '4th Year 1st Sem', '4th Year 2nd Sem', 'Masters / Postgraduate'],
    terms: {
      class: 'Department / Faculty',
      classBn: 'বিভাগ ও অনুষদ (Department)',
      section: 'Batch / Semester',
      sectionBn: 'ব্যাচ ও সেমিস্টার (Semester)',
      subject: 'Course & Credit Hours',
      subjectBn: 'কোর্স ও ক্রেডিট আওয়ার',
      teacher: 'Faculty / Professor / Lecturer',
      teacherBn: 'অনুষদ / অধ্যাপক / প্রভাষক',
      student: 'Undergraduate / Student',
      studentBn: 'শিক্ষার্থী / আন্ডারগ্র্যাজুয়েট',
      exam: 'Midterm / Semester Final',
      examBn: 'মিডটার্ম ও সেমিস্টার ফাইনাল',
      grading: 'CGPA 4.00 Scale',
      gradingBn: 'সিজিপিএ ৪.০০ স্কেল'
    }
  }
};

const USER_ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  INSTITUTE_ADMIN: 'INSTITUTE_ADMIN',
  CO_ADMIN: 'CO_ADMIN',
  OFFICE_STAFF: 'OFFICE_STAFF',
  BRANCH_ADMIN: 'BRANCH_ADMIN',
  TEACHER: 'TEACHER',
  ACCOUNTANT: 'ACCOUNTANT',
  LIBRARIAN: 'LIBRARIAN',
  STAFF: 'STAFF',
  PARENT: 'PARENT',
  STUDENT: 'STUDENT',
};

const SUBSCRIPTION_STATUSES = {
  TRIAL: 'TRIAL',
  ACTIVE: 'ACTIVE',
  PAST_DUE: 'PAST_DUE',
  SUSPENDED: 'SUSPENDED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
};

const BILLING_CYCLES = {
  MONTHLY: 'MONTHLY',
  QUARTERLY: 'QUARTERLY',
  HALF_YEARLY: 'HALF_YEARLY',
  YEARLY: 'YEARLY',
};

const BILLING_MODELS = {
  FIXED_MONTHLY: 'FIXED_MONTHLY',
  PER_STUDENT: 'PER_STUDENT',
};

// Step 28: HR, Teaching & Non-Teaching Staff Constants
const STAFF_CATEGORIES = {
  TEACHING: 'TEACHING',
  NON_TEACHING: 'NON_TEACHING',
};

const EMPLOYMENT_TYPES = {
  PERMANENT: 'PERMANENT',
  PART_TIME: 'PART_TIME',
  CONTRACTUAL: 'CONTRACTUAL',
  PROBATIONARY: 'PROBATIONARY',
  GUEST: 'GUEST',
};

const STAFF_STATUSES = {
  ACTIVE: 'ACTIVE',
  ON_LEAVE: 'ON_LEAVE',
  RESIGNED: 'RESIGNED',
  TERMINATED: 'TERMINATED',
  SUSPENDED: 'SUSPENDED',
};

const LEAVE_TYPES = {
  CASUAL: 'CASUAL',
  SICK: 'SICK',
  EARNED: 'EARNED',
  MATERNITY: 'MATERNITY',
  SPECIAL: 'SPECIAL',
};

const LEAVE_STATUSES = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
};

const RESERVED_SUBDOMAINS = [
  'www',
  'admin',
  'superadmin',
  'app',
  'api',
  'mail',
  'webmail',
  'static',
  'assets',
  'portal',
  'dashboard',
  'support',
  'billing',
  'system',
];

module.exports = {
  INSTITUTE_TYPES,
  INSTITUTE_METADATA,
  USER_ROLES,
  SUBSCRIPTION_STATUSES,
  BILLING_CYCLES,
  BILLING_MODELS,
  STAFF_CATEGORIES,
  EMPLOYMENT_TYPES,
  STAFF_STATUSES,
  LEAVE_TYPES,
  LEAVE_STATUSES,
  RESERVED_SUBDOMAINS,
};
