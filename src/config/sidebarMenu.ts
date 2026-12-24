/**
 * Single Source of Truth: Config-Driven Sidebar Menu Builder
 * Preserves 100% of existing routes & extra features across all 5 portals.
 * Evaluates active route & auto-expands parent dropdowns server-side (zero flicker).
 */

function normalizePath(rawPath: string): string {
  const p = String(rawPath || '/').split('?')[0].trim();
  if (p.length > 1 && p.endsWith('/')) return p.slice(0, -1);
  return p || '/';
}

function checkItemActive(
  item: any,
  reqPath: string,
  reqQuery: Record<string, any>,
  activeMenu: string
): boolean {
  const hrefPath = normalizePath(item.href || '/');
  const isExact = item.exact !== undefined
    ? Boolean(item.exact)
    : (hrefPath === '/' || hrefPath === '/super-admin' || hrefPath === '/admin' || hrefPath === '/teacher' || hrefPath === '/student' || hrefPath === '/guardian');
  const prefixes = Array.isArray(item.matchPrefixes) ? item.matchPrefixes.map(normalizePath) : [hrefPath];
  const excludes = Array.isArray(item.excludePrefixes) ? item.excludePrefixes.map(normalizePath) : [];
  const excludeQueryKeys = Array.isArray(item.excludeQueryKeys) ? item.excludeQueryKeys : [];

  const isExcludedPath = excludes.some((ex: string) => reqPath === ex || reqPath.startsWith(ex + '/'));
  const isExcludedQuery = excludeQueryKeys.some((k: string) => reqQuery[k] !== undefined && String(reqQuery[k]) !== '');
  if (isExcludedPath || isExcludedQuery) return false;

  let active = false;
  if (isExact) {
    active = reqPath === hrefPath;
  } else {
    active = prefixes.some((pref: string) => {
      if (!pref) return false;
      if (pref === '/') return reqPath === '/';
      return reqPath === pref || reqPath.startsWith(pref + '/');
    });
  }

  if (item.matchQuery && typeof item.matchQuery === 'object') {
    const queryMatched = Object.entries(item.matchQuery).every(([k, v]) => String(reqQuery[k] || '') === String(v));
    active = active && queryMatched;
  }

  if (!active && item.activeMenuKey && activeMenu && activeMenu === item.activeMenuKey) {
    active = true;
  }
  return active;
}

function buildSidebarMenu({
  role = 'INSTITUTE_ADMIN',
  tenant = null,
  typeConfig = null,
  hasPerm = () => true,
  hasModule = () => true,
  canAccessCms = undefined,
  canAccessWebsite = undefined,
  currentPath = '/',
  currentQuery = {},
  activeMenu = '',
  sidebarConfig = {},
}: {
  role?: string;
  tenant?: any;
  typeConfig?: any;
  hasPerm?: (perm: string) => boolean;
  hasModule?: (mod: string) => boolean;
  canAccessCms?: boolean;
  canAccessWebsite?: boolean;
  currentPath?: string;
  currentQuery?: Record<string, any>;
  activeMenu?: string;
  sidebarConfig?: { hiddenLinks?: string[]; hiddenSections?: string[] };
} = {}) {
  const _canCms = (canAccessCms !== undefined || canAccessWebsite !== undefined)
    ? Boolean(canAccessCms || canAccessWebsite)
    : (hasModule('MODULE_PUBLIC_WEBSITE') && (hasPerm('cms.manage') || hasPerm('public_website.manage') || hasPerm('public_website.edit') || hasPerm('public_website.view') || hasPerm('website.manage') || hasPerm('settings.manage')));
  const _role = String(role || 'INSTITUTE_ADMIN').toUpperCase();
  const _isTeacher = _role === 'TEACHER';
  const _isStudent = _role === 'STUDENT';
  const _isGuardian = _role === 'PARENT' || _role === 'GUARDIAN';
  const reqPath = normalizePath(currentPath);
  const reqQuery = currentQuery || {};
  const hiddenLinks = Array.isArray(sidebarConfig?.hiddenLinks) ? sidebarConfig.hiddenLinks : [];
  const hiddenSections = Array.isArray(sidebarConfig?.hiddenSections) ? sidebarConfig.hiddenSections : [];

  let rawItems = [];

  if (_isTeacher) {
    rawItems = [
      {
        type: 'link',
        id: 'teacher-dashboard',
        href: '/teacher',
        labelBn: 'শিক্ষক ড্যাশবোর্ড',
        labelEn: 'Teacher Dashboard',
        exact: true,
        matchPrefixes: ['/teacher', '/teacher/dashboard'],
        excludePrefixes: ['/teacher/classes', '/teacher/attendance', '/teacher/marks', '/teacher/lms'],
        activeMenuKey: 'teacher-dashboard',
        iconPath: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
      },
      {
        type: 'group',
        id: 'teacher-academics',
        labelBn: 'একাডেমিক ও ক্লাস',
        labelEn: 'Academics & Classes',
        iconPath: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10',
        children: [
          { id: 't-classes', href: '/teacher/classes', labelBn: 'আমার ক্লাসসমূহ', labelEn: 'My Classes' },
          { id: 't-attendance', href: '/attendance', labelBn: 'হাজিরা ব্যবস্থাপনা', labelEn: 'Attendance', matchPrefixes: ['/attendance', '/teacher/attendance'] },
          { id: 't-leaves', href: '/student-leaves', labelBn: 'ছুটি অনুমোদন', labelEn: 'Student & Staff Leaves', matchPrefixes: ['/student-leaves', '/teacher/student-leaves'] },
          hasModule('MODULE_LMS') && { id: 't-lms', href: '/lms', labelBn: 'মিনি এলএমএস ও অ্যাসাইনমেন্ট', labelEn: 'Mini LMS', matchPrefixes: ['/lms'] },
          hasModule('MODULE_LMS') && { id: 't-live', href: '/teacher/lms/live-classes', labelBn: 'লাইভ ক্লাস পরিচালনা', labelEn: 'Live Classroom', matchPrefixes: ['/teacher/lms/live-classes', '/classroom/live'], badge: 'LIVE' },
        ].filter(Boolean),
      },
      {
        type: 'group',
        id: 'teacher-exams',
        labelBn: 'পরীক্ষা ও এআই টুলস',
        labelEn: 'Exams & AI Tools',
        iconPath: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
        children: [
          { id: 't-exam', href: '/examinations', labelBn: 'পরীক্ষা ও নম্বর এন্ট্রি', labelEn: 'Exams & Marks', matchPrefixes: ['/examinations', '/exams', '/teacher/marks'] },
          hasModule('MODULE_AI_GENERATOR') && { id: 't-ai', href: '/ai-generator', labelBn: 'AI প্রশ্ন ও লেসন প্ল্যান', labelEn: 'AI Question & Lesson Plan' },
        ].filter(Boolean),
      },
      _canCms && {
        type: 'group',
        id: 'teacher-website',
        labelBn: 'ওয়েবসাইট ও সিএমএস',
        labelEn: 'Website & CMS',
        iconPath: 'M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9',
        children: [
          { id: 't-cms', href: '/admin/cms', labelBn: 'ওয়েবসাইট ও নোটিশ CMS', labelEn: 'Website & CMS', matchPrefixes: ['/admin/cms', '/admin/website', '/settings/cms'] },
          { id: 't-site', href: '/site', labelBn: 'পাবলিক ওয়েবসাইট দেখুন', labelEn: 'Public Campus Site', target: '_blank', matchPrefixes: ['/site'] },
        ],
      },
    ].filter(Boolean);
  } else if (_isStudent) {
    rawItems = [
      {
        type: 'link',
        id: 'student-dashboard',
        href: '/student',
        labelBn: 'শিক্ষার্থী ড্যাশবোর্ড',
        labelEn: 'Student Dashboard',
        exact: true,
        matchPrefixes: ['/student', '/student/dashboard'],
        excludePrefixes: ['/student/routine', '/student/lms', '/student/results', '/student/fees'],
        iconPath: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
      },
      {
        type: 'group',
        id: 'student-academics',
        labelBn: 'পড়াশোনা ও রুটিন',
        labelEn: 'Academics & LMS',
        iconPath: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
        children: [
          { id: 's-routine', href: '/student/routine', labelBn: 'ক্লাস ও পরীক্ষার রুটিন', labelEn: 'Class & Exam Routine' },
          hasModule('MODULE_LMS') && { id: 's-lms', href: '/student/lms', labelBn: 'লাইভ ক্লাস ও পড়াশোনা', labelEn: 'Live Class & LMS', matchPrefixes: ['/student/lms', '/lms', '/classroom/live'], badge: 'LIVE' },
          { id: 's-results', href: '/student/results', labelBn: 'আমার ফলাফল ও মার্কশিট', labelEn: 'Results & Marksheets' },
          { id: 's-leaves', href: '/student-leaves', labelBn: 'ছুটির আবেদন', labelEn: 'Leave Application', matchPrefixes: ['/student-leaves', '/student/leaves'] },
        ].filter(Boolean),
      },
      {
        type: 'link',
        id: 'student-fees',
        href: '/student/fees',
        labelBn: 'ফি ও পেমেন্ট ইতিহাস',
        labelEn: 'Fees & Payments',
        iconPath: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z',
      },
    ];
  } else if (_isGuardian) {
    rawItems = [
      {
        type: 'link',
        id: 'guardian-dashboard',
        href: '/guardian',
        labelBn: 'অভিভাবক ড্যাশবোর্ড',
        labelEn: 'Guardian Dashboard',
        exact: true,
        matchPrefixes: ['/guardian', '/parent'],
        iconPath: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
      },
      {
        type: 'group',
        id: 'guardian-child',
        labelBn: 'সন্তানের পড়াশোনা ও ছুটি',
        labelEn: 'Ward Progress & Leaves',
        iconPath: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z',
        children: [
          { id: 'g-routine', href: '/student/routine', labelBn: 'সন্তানের রুটিন', labelEn: 'Child Routine' },
          { id: 'g-results', href: '/examinations', labelBn: 'পরীক্ষার ফলাফল', labelEn: 'Exam Results' },
          { id: 'g-leaves', href: '/student-leaves', labelBn: 'সন্তানের ছুটির আবেদন', labelEn: 'Leave Request', matchPrefixes: ['/student-leaves', '/guardian/leaves'] },
        ],
      },
      {
        type: 'group',
        id: 'guardian-services',
        labelBn: 'পেমেন্ট ও গেট পাস',
        labelEn: 'Payments & Gate Pass',
        iconPath: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z',
        children: [
          hasModule('MODULE_ONLINE_PAYMENT') && { id: 'g-pay', href: '/payment', labelBn: 'অনলাইন ফি পরিশোধ', labelEn: 'Online Fee Payment' },
          hasModule('MODULE_GATE_PASS') && { id: 'g-gatepass', href: '/gatepass', labelBn: 'ডিজিটাল গেট পাস', labelEn: 'Digital Gate Pass' },
        ].filter(Boolean),
      },
    ];
  } else {
    // INSTITUTE_ADMIN / STAFF PORTAL
    const isMadrasa = tenant && (tenant.instituteType === 'QAWMI_MADRASA' || tenant.instituteType === 'ALIA_MADRASA');
    const hasHifz = isMadrasa && (!typeConfig || typeConfig.hasHifz || hasModule('MODULE_HIFZ_DAILY_TRACKER'));

    rawItems = [
      {
        type: 'link',
        id: 'admin-dashboard',
        href: '/',
        labelBn: 'ড্যাশবোর্ড',
        labelEn: 'Dashboard',
        exact: true,
        matchPrefixes: ['/', '/admin', '/admin/dashboard'],
        excludePrefixes: ['/admin/students', '/admin/attendance', '/admin/lms', '/admin/exams', '/admin/documents', '/admin/accounts', '/admin/hr', '/admin/settings', '/admin/notices', '/admin/excel', '/admin/student-leaves'],
        iconPath: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
      },
      hasPerm('students.view') && {
        type: 'group',
        id: 'grp-students',
        labelBn: 'শিক্ষার্থী ও ভর্তি',
        labelEn: 'Students & Admission',
        iconPath: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z',
        children: [
          { id: 'stu-list', href: '/admin/students', labelBn: 'শিক্ষার্থীর তালিকা', labelEn: 'Student List', matchPrefixes: ['/admin/students', '/students'], excludePrefixes: ['/students/admission'] },
          hasPerm('students.create') && { id: 'stu-adm', href: '/students/admission', labelBn: 'ভর্তি আবেদন ফরম', labelEn: 'Direct Admission', matchPrefixes: ['/students/admission'] },
          hasPerm('students.create') && { id: 'stu-camp', href: '/admin/admissions', labelBn: 'অনলাইন ভর্তি ক্যাম্পেইন', labelEn: 'Online Admission Desk', matchPrefixes: ['/admin/admissions'] },
          hasPerm('students.create') && { id: 'stu-import', href: '/admin/excel/import', labelBn: 'এক্সেল বাল্ক ইম্পোর্ট', labelEn: 'Bulk Excel Import', matchPrefixes: ['/admin/excel'] },
        ].filter(Boolean),
      },
      (hasPerm('attendance.view') || hasHifz) && {
        type: 'group',
        id: 'grp-attendance',
        labelBn: 'হাজিরা ও ছুটি',
        labelEn: 'Attendance & Leaves',
        iconPath: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
        children: [
          hasPerm('attendance.view') && { id: 'att-reg', href: '/attendance', labelBn: 'হাজিরা খাতা', labelEn: 'Attendance Register', matchPrefixes: ['/attendance'] },
          hasPerm('attendance.view') && { id: 'att-leaves', href: '/student-leaves', labelBn: 'শিক্ষার্থী ছুটি অনুমোদন', labelEn: 'Student Leaves', matchPrefixes: ['/student-leaves', '/admin/student-leaves'] },
          hasPerm('attendance.view') && { id: 'att-shifts', href: '/admin/attendance/shifts', labelBn: 'শিফট ও টাইম ইঞ্জিন', labelEn: 'Shifts & Time Engine', matchPrefixes: ['/admin/attendance/shifts'] },
          hasPerm('attendance.view') && { id: 'att-dev', href: '/admin/attendance/devices', labelBn: 'বায়োমেট্রিক ডিভাইস', labelEn: 'Biometric Devices', matchPrefixes: ['/admin/attendance/devices'] },
          hasHifz && { id: 'att-hifz', href: '/hifz', labelBn: 'হিফজ ও নাজেরা ট্র্যাকার', labelEn: 'Hifz Daily Tracker', matchPrefixes: ['/hifz'] },
        ].filter(Boolean),
      },
      hasPerm('academic.view') && {
        type: 'group',
        id: 'grp-academics',
        labelBn: 'একাডেমিক ও এলএমএস',
        labelEn: 'Academics & LMS',
        iconPath: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
        children: [
          { id: 'acad-cls', href: '/academic/classes', labelBn: 'শ্রেণি ও শাখা', labelEn: 'Classes & Sections', matchPrefixes: ['/academic/classes'] },
          { id: 'acad-sub', href: '/academic/subjects', labelBn: 'পাঠ্য বিষয়সমূহ', labelEn: 'Subjects', matchPrefixes: ['/academic/subjects'] },
          { id: 'acad-rt', href: '/routine', labelBn: 'রুটিন স্টুডিও', labelEn: 'Routine Studio', matchPrefixes: ['/routine', '/admin/routine'] },
          { id: 'acad-syl', href: '/syllabus', labelBn: 'সিলেবাস ও পাঠ্যক্রম', labelEn: 'Syllabus & Curriculum', matchPrefixes: ['/syllabus', '/admin/syllabus'] },
          hasModule('MODULE_LMS') && { id: 'acad-lms', href: '/lms', labelBn: 'মিনি এলএমএস ও অ্যাসাইনমেন্ট', labelEn: 'Mini LMS', matchPrefixes: ['/lms'] },
          hasModule('MODULE_LMS') && { id: 'acad-live', href: '/admin/lms/live-classes', labelBn: 'লাইভ ক্লাসরুম', labelEn: 'Live Classroom', matchPrefixes: ['/admin/lms/live-classes', '/classroom/live'], badge: 'LIVE' },
        ].filter(Boolean),
      },
      (hasPerm('exams.view') || hasPerm('exams.manage')) && {
        type: 'group',
        id: 'grp-exams',
        labelBn: 'পরীক্ষা, ফলাফল ও ডকুমেন্টস',
        labelEn: 'Exams & Documents',
        iconPath: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
        children: [
          hasPerm('exams.view') && { id: 'ex-main', href: '/examinations', labelBn: 'পরীক্ষা ব্যবস্থাপনা', labelEn: 'Examinations', matchPrefixes: ['/examinations', '/exams'], excludePrefixes: ['/admin/exams/sessions', '/admin/exams/results', '/admin/exams/settings', '/examinations/seat-plan', '/examinations/halls', '/examinations/invigilation', '/examinations/incidents'] },
          hasPerm('exams.view') && { id: 'ex-ses', href: '/admin/exams/sessions', labelBn: 'শিক্ষাবর্ষ ও পরীক্ষার সেশন', labelEn: 'Exam Sessions & Years', matchPrefixes: ['/admin/exams/sessions', '/examinations/sessions'] },
          hasPerm('exams.view') && { id: 'ex-seat', href: '/examinations/seat-plan', labelBn: 'সিট প্ল্যান স্টুডিও', labelEn: 'Seat Plan Studio', matchPrefixes: ['/examinations/seat-plan', '/exams/seat-plan'] },
          hasPerm('exams.view') && { id: 'ex-hall', href: '/examinations/halls', labelBn: 'পরীক্ষার হল ও কক্ষ', labelEn: 'Exam Halls & Rooms', matchPrefixes: ['/examinations/halls', '/exams/halls'] },
          hasPerm('exams.view') && { id: 'ex-inv', href: '/examinations/invigilation', labelBn: 'পরিদর্শক ডিউটি', labelEn: 'Invigilation Duty', matchPrefixes: ['/examinations/invigilation', '/exams/invigilation'] },
          hasPerm('exams.view') && { id: 'ex-inc', href: '/examinations/incidents', labelBn: 'শৃঙ্খলা ও ঘটনা লগ', labelEn: 'Exam Incidents', matchPrefixes: ['/examinations/incidents', '/exams/incidents'] },
          hasPerm('exams.view') && { id: 'ex-res', href: '/admin/exams/results', labelBn: 'শ্রেণি ও বিভাগভিত্তিক ফলাফল', labelEn: 'Class & Section Results', matchPrefixes: ['/admin/exams/results', '/examinations/results'] },
          hasPerm('exams.view') && { id: 'ex-set', href: '/admin/exams/settings', labelBn: 'নম্বর ও গ্রেডিং সেটিংস', labelEn: 'Exam Marking Settings', matchPrefixes: ['/admin/exams/settings', '/examinations/settings'] },
          (hasPerm('exams.manage') && hasModule('MODULE_AI_GENERATOR')) && { id: 'ex-ai', href: '/ai-generator', labelBn: 'AI প্রশ্ন ও লেসন প্ল্যান', labelEn: 'AI Question & Lesson Plan', matchPrefixes: ['/ai-generator'] },
          hasPerm('settings.view') && { id: 'ex-doc', href: '/admin/documents', labelBn: 'ডকুমেন্টস ও আইডি কার্ড', labelEn: 'Documents & ID Cards', matchPrefixes: ['/admin/documents', '/admin/id-cards', '/id-cards', '/settings/document', '/settings/receipt'] },
        ].filter(Boolean),
      },
      (hasPerm('fees.view') || hasPerm('accounts.view') || hasPerm('expenses.view') || hasPerm('payroll.view')) && {
        type: 'group',
        id: 'grp-finance',
        labelBn: 'হিসাব, ফি ও বেতন',
        labelEn: 'Finance & Payroll',
        iconPath: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z',
        children: [
          hasPerm('fees.view') && { id: 'fin-pos', href: '/admin/accounts/collect-fee', labelBn: 'স্মার্ট ফি আদায় (POS)', labelEn: 'Smart Fee POS', matchPrefixes: ['/admin/accounts/collect-fee', '/admin/fees/collect'] },
          hasPerm('fees.view') && { id: 'fin-inv', href: '/accounts/invoices', labelBn: 'ইনভয়েস ও রসিদ', labelEn: 'Invoices & Receipts', matchPrefixes: ['/accounts/invoices', '/accounts/fees'] },
          hasPerm('fees.manage') && { id: 'fin-str', href: '/admin/accounts/fee-structure', labelBn: 'ফি সেটআপ ও কাঠামো', labelEn: 'Fee Structure Setup', matchPrefixes: ['/admin/accounts/fee-structure', '/accounts/fee-structure'] },
          hasPerm('accounts.view') && { id: 'fin-ecat', href: '/admin/accounts/expense-categories', labelBn: 'খরচের খাত (Expense Heads)', labelEn: 'Expense Categories', matchPrefixes: ['/admin/accounts/expense-categories'] },
          hasPerm('expenses.view') && { id: 'fin-exp', href: '/accounts/expenses', labelBn: 'দৈনিক খরচ ও ভাউচার', labelEn: 'Daily Expenses', matchPrefixes: ['/accounts/expenses', '/admin/accounts/expenses'] },
          hasPerm('accounts.view') && { id: 'fin-led', href: '/admin/accounts/ledger', labelBn: 'আয়-ব্যয় লেজার (P&L)', labelEn: 'Accounts Ledger', matchPrefixes: ['/admin/accounts/ledger'] },
          hasPerm('accounts.view') && { id: 'fin-bs', href: '/accounts/balance-sheet', labelBn: 'ব্যালেন্স শিট', labelEn: 'Balance Sheet', matchPrefixes: ['/accounts/balance-sheet'] },
          hasPerm('payroll.view') && { id: 'fin-pay', href: '/accounts/payroll', labelBn: 'স্টাফ বেতন ও পে-লিস্ট', labelEn: 'Staff Payroll & Pay List', matchPrefixes: ['/accounts/payroll', '/admin/accounts/payroll'] },
        ].filter(Boolean),
      },
      hasPerm('hr.view') && {
        type: 'group',
        id: 'grp-hr',
        labelBn: 'এইচআর ও স্টাফ',
        labelEn: 'HR & Staff',
        iconPath: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
        children: [
          { id: 'hr-dir', href: '/admin/hr', labelBn: 'স্টাফ ডিরেক্টরি', labelEn: 'Staff Directory', matchPrefixes: ['/admin/hr'], excludePrefixes: ['/admin/hr/attendance', '/admin/hr/leaves', '/admin/hr/staff'] },
          { id: 'hr-att', href: '/admin/hr/attendance', labelBn: 'স্টাফ হাজিরা', labelEn: 'Staff Attendance', matchPrefixes: ['/admin/hr/attendance'] },
          { id: 'hr-lv', href: '/admin/hr/leaves', labelBn: 'স্টাফ ছুটি ব্যবস্থাপনা', labelEn: 'Staff Leaves', matchPrefixes: ['/admin/hr/leaves'] },
          hasPerm('settings.manage') && { id: 'hr-adm', href: '/admin/hr/staff?tab=ADMINS', labelBn: 'অ্যাডমিন ও সাব-অ্যাডমিন', labelEn: 'Admins & Sub-Admins', matchPrefixes: ['/admin/hr/staff', '/admin/staff-users'], matchQuery: { tab: 'ADMINS' } },
        ].filter(Boolean),
      },
      (hasPerm('communication.view') || hasPerm('sms.manage') || hasModule('MODULE_GATE_PASS') || hasPerm('settings.view')) && {
        type: 'group',
        id: 'grp-comm',
        labelBn: 'যোগাযোগ, নোটিশ ও গেট পাস',
        labelEn: 'Communication & Notices',
        iconPath: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
        children: [
          (hasPerm('communication.view') || hasPerm('sms.manage')) && { id: 'comm-msg', href: '/settings/communication', labelBn: 'হোয়াটসঅ্যাপ ও এসএমএস', labelEn: 'WhatsApp & SMS', matchPrefixes: ['/settings/communication'] },
          hasModule('MODULE_GATE_PASS') && { id: 'comm-gp', href: '/gatepass', labelBn: 'ডিজিটাল গেট পাস', labelEn: 'Digital Gate Pass', matchPrefixes: ['/gatepass'] },
          hasPerm('settings.view') && { id: 'comm-not', href: '/admin/notices', labelBn: 'অফিশিয়াল নোটিশ বোর্ড', labelEn: 'Official Notices', matchPrefixes: ['/admin/notices'], excludePrefixes: ['/admin/notices/letterhead'] },
          hasPerm('settings.view') && { id: 'comm-lh', href: '/admin/notices/letterhead', labelBn: 'লেটারহেড ও প্যাড সেটিংস', labelEn: 'Letterhead Settings', matchPrefixes: ['/admin/notices/letterhead'] },
        ].filter(Boolean),
      },
      (hasPerm('system.manage') || hasPerm('settings.manage') || hasPerm('settings.view') || _canCms) && {
        type: 'group',
        id: 'grp-settings',
        labelBn: 'সিস্টেম ও ওয়েবসাইট',
        labelEn: 'Settings & Website',
        iconPath: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z',
        children: [
          (hasPerm('settings.manage') || hasPerm('system.manage')) && { id: 'set-perm', href: '/settings/permissions', labelBn: 'রোল ও পারমিশন ম্যাট্রিক্স', labelEn: 'Role Permissions', matchPrefixes: ['/settings/permissions'] },
          (hasPerm('settings.manage') || hasPerm('system.manage')) && { id: 'set-ctrl', href: '/admin/settings', labelBn: 'প্রতিষ্ঠান কন্ট্রোল সেন্টার', labelEn: 'Control Center', matchPrefixes: ['/admin/settings'] },
          _canCms && { id: 'set-cms', href: '/admin/cms', labelBn: 'ওয়েবসাইট ও নোটিশ CMS', labelEn: 'Website CMS', matchPrefixes: ['/admin/cms', '/admin/website', '/settings/cms'] },
          _canCms && { id: 'set-site', href: '/site', labelBn: 'পাবলিক ওয়েবসাইট দেখুন', labelEn: 'Public Campus Site', target: '_blank', matchPrefixes: ['/site'] },
        ].filter(Boolean),
      },
    ].filter(Boolean);
  }

  // Evaluate active states & auto-open matching parent groups server-side
  let activeGroupId: string | null = null;
  const items = rawItems
    .filter((it) => !hiddenSections.includes(it.id))
    .map((it) => {
      if (it.type === 'link') {
        if (hiddenLinks.includes(it.href)) return null;
        const isActive = checkItemActive(it, reqPath, reqQuery, activeMenu);
        return { ...it, isActive };
      }
      const children = (it.children || [])
        .filter((c: any) => !hiddenLinks.includes(c.href))
        .map((c: any) => ({ ...c, isActive: checkItemActive(c, reqPath, reqQuery, activeMenu) }));
      if (children.length === 0) return null;
      const hasActiveChild = children.some((c: any) => c.isActive);
      if (hasActiveChild && !activeGroupId) activeGroupId = it.id;
      return { ...it, children, hasActiveChild, isOpen: hasActiveChild };
    })
    .filter(Boolean);

  return { items, activeGroupId };
}

export { buildSidebarMenu, normalizePath };
