/**
 * Dynamic Public Institute Website (CMS) Repository
 * Powers customizable public landing pages, notice boards, teacher directories,
 * and campus galleries for each tenant.
 */

const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

// Seed website configurations per tenant type
const SEED_CMS_CONFIGS = new Map([
  [
    'ten-school-001',
    {
      id: 'cms-cfg-001',
      tenantId: 'ten-school-001',
      heroTitle: 'রাইজএক্স মডেল স্কুল অ্যান্ড কলেজে স্বাগতম',
      heroSubtitle: 'জ্ঞান, নৈতিকতা ও মানবিক উৎকর্ষের আদর্শ শিক্ষাপ্রতিষ্ঠান',
      heroImageUrl: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1600&q=80',
      aboutTitle: 'আমাদের ঐতিহ্য ও অগ্রযাত্রা',
      aboutText: '১৯৯৪ সালে প্রতিষ্ঠিত রাইজএক্স মডেল স্কুল অ্যান্ড কলেজ দেশের অন্যতম শীর্ষস্থানীয় বিদ্যাপীঠ। আধুনিক বিজ্ঞানাগার, সমৃদ্ধ কম্পিউটার ল্যাব, বিষয়ভিত্তিক বিশেষজ্ঞ শিক্ষক এবং যুগোপযোগী পাঠ্যক্রমের মাধ্যমে আমরা আগামীর স্মার্ট বাংলাদেশের দক্ষ নাগরিক গড়ে তুলছি।',
      principalName: 'প্রফেসর ড. মুহাম্মদ নুরুল ইসলাম',
      principalDesignation: 'অধ্যক্ষ ও সদস্য সচিব',
      principalMessage: 'প্রিয় শিক্ষার্থী ও অভিভাবকমণ্ডলী, শিক্ষাই জাতির মেরুদণ্ড। আমরা প্রতিটি শিক্ষার্থীর অন্তর্নিহিত মেধা ও সৃজনশীলতার বিকাশ ঘটিয়ে নৈতিক চরিত্রবান, আধুনিক জ্ঞানসম্পন্ন ও দেশপ্রেমিক মানুষ তৈরিতে অঙ্গীকারবদ্ধ। আমাদের শিক্ষার্থীবান্ধব পরিবেশ ও প্রযুক্তিনির্ভর ব্যবস্থাপনা আপনাদের আস্থা অর্জনে নিরন্তর নিয়োজিত।',
      principalPhotoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
      statsStudents: '১,৮৫০+',
      statsTeachers: '৪৮+',
      statsPassRate: '৯৯.৬%',
      statsCampusAcre: '৪.৫ একর',
      contactEmail: 'info@rmsc.edu.bd',
      contactPhone: '+880 1712-000000',
      contactAddress: 'হাউজ #১২, রোড #৪, ধানমন্ডি, ঢাকা-১২০৫',
      facebookUrl: 'https://facebook.com',
      youtubeUrl: 'https://youtube.com',
      primaryColor: '#1e3a8a', // Deep Blue
      accentColor: '#0d9488',  // Emerald Teal
      updatedAt: new Date(),
    },
  ],
  [
    'ten-college-002',
    {
      id: 'cms-cfg-002',
      tenantId: 'ten-college-002',
      heroTitle: 'রাইজএক্স আইডিয়াল কলেজে স্বাগতম',
      heroSubtitle: 'উচ্চমাধ্যমিক (বিজ্ঞান, ব্যবসায় শিক্ষা ও মানবিক) শিক্ষার শ্রেষ্ঠ বিদ্যাপীঠ',
      heroImageUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1600&q=80',
      aboutTitle: 'কলেজ পরিচিতি ও লক্ষ্য',
      aboutText: 'রাইজএক্স আইডিয়াল কলেজ ঢাকা শিক্ষা বোর্ডের অধীনে পরিচালিত একটি বিশেষায়িত কলেজ। মেডিকেল, বুয়েট ও ঢাকা বিশ্ববিদ্যালয় ভর্তি পরীক্ষার প্রস্তুতিমূলক স্পেশাল একাডেমিক কেয়ারের জন্য এটি সুপরিচিত।',
      principalName: 'প্রফেসর শাহরিয়ার আলম',
      principalDesignation: 'অধ্যক্ষ, রাইজএক্স আইডিয়াল কলেজ',
      principalMessage: 'এইচএসসি পর্যায়ের ২ বছর শিক্ষার্থীদের ক্যারিয়ার গড়ার অত্যন্ত গুরুত্বপূর্ণ সময়। সময়নিষ্ঠ পাঠদান ও নিবিড় মনিটরিংয়ের মাধ্যমে আমরা বোর্ড পরীক্ষায় শতভাগ এ+ নিশ্চিত করতে দৃঢ়প্রতিজ্ঞ।',
      principalPhotoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      statsStudents: '১,২০০+',
      statsTeachers: '৫২+',
      statsPassRate: '১০০%',
      statsCampusAcre: '৩.২ একর',
      contactEmail: 'admissions@ric.edu.bd',
      contactPhone: '+880 1712-111111',
      contactAddress: 'মিরপুর-১০, ঢাকা-১২১৬',
      facebookUrl: 'https://facebook.com',
      youtubeUrl: 'https://youtube.com',
      primaryColor: '#0f766e',
      accentColor: '#f59e0b',
      updatedAt: new Date(),
    },
  ],
]);

const SEED_NOTICES = [
  {
    id: 'not-001',
    tenantId: 'ten-school-001',
    title: '২০২৬ শিক্ষাবর্ষের সকল শ্রেণির ভর্তি কার্যক্রমের সময়সূচি ও নিয়মাবলী',
    content: 'আগামী ১লা ডিসেম্বর থেকে ৬ষ্ঠ হতে ৯ম শ্রেণির অনলাইন ভর্তি আবেদন শুরু হবে। আগ্রহী অভিভাবকগণ প্রতিষ্ঠানের ওয়েবসাইট থেকে সরাসরি ফরম পূরণ করতে পারবেন।',
    category: 'ADMISSION',
    attachmentUrl: '/uploads/notices/admission_notice_2026.pdf',
    isPinned: true,
    publishedAt: new Date('2026-11-20T09:00:00Z'),
  },
  {
    id: 'not-002',
    tenantId: 'ten-school-001',
    title: 'অর্ধবার্ষিক মূল্যায়ন পরীক্ষা ২০২৬ এর চূড়ান্ত রুটিন ও সিলেবাস প্রকাশ',
    content: 'সকল শ্রেণির অর্ধবার্ষিক পরীক্ষা আগামী ১০ই ডিসেম্বর থেকে শুরু হবে। বিষয়ভিত্তিক পূর্ণাঙ্গ পরীক্ষার সময়সূচি পিডিএফ ফাইলে সংযুক্ত করা হলো।',
    category: 'EXAM',
    attachmentUrl: '/uploads/notices/half_yearly_routine_2026.pdf',
    isPinned: true,
    publishedAt: new Date('2026-11-22T10:30:00Z'),
  },
  {
    id: 'not-003',
    tenantId: 'ten-school-001',
    title: 'শহীদ বুদ্ধিজীবী দিবস ও মহান বিজয় দিবস উপলক্ষে বিশেষ আলোচনা ও সাংস্কৃতিক প্রতিযোগিতা',
    content: '১৬ই ডিসেম্বর মহান বিজয় দিবস উদযাপন উপলক্ষে রচনা ও চিত্রাঙ্কন প্রতিযোগিতা অনুষ্ঠিত হবে। ইচ্ছুক শিক্ষার্থীদের আগামী ৫ই ডিসেম্বরের মধ্যে নাম তালিকাভুক্ত করার নির্দেশ দেওয়া হচ্ছে।',
    category: 'GENERAL',
    attachmentUrl: null,
    isPinned: false,
    publishedAt: new Date('2026-11-24T14:00:00Z'),
  },
  {
    id: 'not-col-001',
    tenantId: 'ten-college-002',
    title: 'এইচএসসি ১ম বর্ষ সমাপনী পরীক্ষা ২০২৬ এর রুটিন প্রকাশ',
    content: 'একাদশ শ্রেণির শিক্ষার্থীদের ১ম বর্ষ সমাপনী পরীক্ষা আগামী ১৫ই ডিসেম্বর থেকে শুরু হবে। ব্যবহারিক ও তত্ত্বীয় পরীক্ষার পূর্ণাঙ্গ রুটিন নোটিশ বোর্ডে দেওয়া হলো।',
    category: 'EXAM',
    attachmentUrl: '/uploads/notices/hsc_routine_2026.pdf',
    isPinned: true,
    publishedAt: new Date('2026-11-25T10:00:00Z'),
  },
  {
    id: 'not-alia-001',
    tenantId: 'ten-alia-003',
    title: 'দাখিল ও আলিম প্রাক-নির্বাচনী পরীক্ষার ফি জমাদান সংক্রান্ত বিজ্ঞপ্তি',
    content: 'দাখিল ও আলিম ২০২৬ শিক্ষাবর্ষের শিক্ষার্থীদের নির্বাচনী পরীক্ষার ফি আগামী ৫ই ডিসেম্বরের মধ্যে পরিশোধ করার অনুরোধ করা হলো।',
    category: 'ACADEMIC',
    attachmentUrl: '/uploads/notices/dakhil_fee_notice.pdf',
    isPinned: true,
    publishedAt: new Date('2026-11-25T11:00:00Z'),
  },
  {
    id: 'not-qwm-001',
    tenantId: 'ten-qawmi-004',
    title: 'হিফজুল কুরআন বিভাগীয় সাময়িক ইমতিহান ও দস্তারবন্দী অনুষ্ঠান',
    content: 'আসন্ন রবিউস সানি মাসে হিফজ সমাপ্তকারী ছাত্রদের পাগড়ি প্রদান ও পুরস্কার বিতরণী মাহফিল অনুষ্ঠিত হবে ইনশাআল্লাহ।',
    category: 'GENERAL',
    attachmentUrl: null,
    isPinned: true,
    publishedAt: new Date('2026-11-25T12:00:00Z'),
  },
];

const SEED_GALLERIES = [
  {
    id: 'gal-001',
    tenantId: 'ten-school-001',
    title: 'আধুনিক পদার্থবিজ্ঞান ও রসায়ন ল্যাবরেটরি',
    category: 'Science Lab',
    imageUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=800&q=80',
    caption: 'শিক্ষার্থীদের ব্যবহারিক ক্লাসের জন্য সম্পূর্ণ শীতাতপ নিয়ন্ত্রিত আধুনিক গবেষণাগার।',
    displayOrder: 1,
  },
  {
    id: 'gal-002',
    tenantId: 'ten-school-001',
    title: 'সবুজ ক্যাম্পাস ও ফুটবল খেলার মাঠ',
    category: 'Campus',
    imageUrl: 'https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?auto=format&fit=crop&w=800&q=80',
    caption: 'প্রাকৃতিক ছায়াশীতল ক্যাম্পাস ও সুপরিসর ক্রীড়াঙ্গন।',
    displayOrder: 2,
  },
  {
    id: 'gal-003',
    tenantId: 'ten-school-001',
    title: 'ডিজিটাল কম্পিউটার ল্যাব ও কোডিং ক্লাব',
    category: 'Computer Lab',
    imageUrl: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
    caption: '৫০টি আধুনিক কম্পিউটারে সজ্জিত প্রোগ্রামিং ও আইসিটি ল্যাব।',
    displayOrder: 3,
  },
  {
    id: 'gal-004',
    tenantId: 'ten-school-001',
    title: 'বার্ষিক ক্রীড়া প্রতিযোগিতা ও পুরস্কার বিতরণী',
    category: 'Sports',
    imageUrl: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=800&q=80',
    caption: 'মনোজ্ঞ কুচকাওয়াজ ও ক্রীড়াবিদদের সম্মাননা প্রদান।',
    displayOrder: 4,
  },
];

class CmsRepository {
  async getConfig(tenantId, tenantInfo = null) {
    if (process.env.DB_DISABLED === 'true') {
      let cfg = SEED_CMS_CONFIGS.get(tenantId);
      if (!cfg) {
        cfg = {
          id: `cms-cfg-${Date.now()}`,
          tenantId,
          heroTitle: `স্বাগতম - ${tenantInfo?.name || 'শিক্ষাপ্রতিষ্ঠান'}`,
          heroSubtitle: 'জ্ঞান, চরিত্র ও মানবিক মূল্যবোধের সমন্বিত বিদ্যাপীঠ',
          heroImageUrl: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1600&q=80',
          aboutTitle: 'প্রতিষ্ঠান পরিচিতি',
          aboutText: `${tenantInfo?.name || 'আমাদের প্রতিষ্ঠান'} শিক্ষাক্ষেত্রে একটি নির্ভরযোগ্য নাম। আমরা মানসম্পন্ন পাঠদান ও নিবিড় পরিচর্যার মাধ্যমে ভবিষ্যৎ নেতৃত্ব গড়ে তুলি।`,
          principalName: 'মুহাম্মদ নজরুল ইসলাম',
          principalDesignation: 'অধ্যক্ষ / সুপারিনটেনডেন্ট',
          principalMessage: 'সুশৃঙ্খল পরিবেশ ও আধুনিক পাঠ্যক্রম আমাদের প্রধান শক্তি। শিক্ষার্থীদের সামগ্রিক উন্নতি সাধনে আমরা সদা সচেষ্ট।',
          principalPhotoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
          statsStudents: '১,০০০+',
          statsTeachers: '৩৫+',
          statsPassRate: '৯৯%',
          statsCampusAcre: '৩.৫ একর',
          contactEmail: tenantInfo?.email || 'contact@institute.edu.bd',
          contactPhone: tenantInfo?.phone || '+880 1712-000000',
          contactAddress: tenantInfo?.addressLine1 || 'ঢাকা, বাংলাদেশ',
          facebookUrl: 'https://facebook.com',
          youtubeUrl: 'https://youtube.com',
          primaryColor: '#1e3a8a',
          accentColor: '#0d9488',
          updatedAt: new Date(),
        };
        SEED_CMS_CONFIGS.set(tenantId, cfg);
      }
      return cfg;
    }

    try {
      let cfg = await prisma.cmsWebsiteConfig.findUnique({
        where: { tenantId },
      });
      if (!cfg) {
        cfg = await prisma.cmsWebsiteConfig.create({
          data: {
            tenantId,
            heroTitle: `স্বাগতম - ${tenantInfo?.name || 'শিক্ষাপ্রতিষ্ঠান'}`,
            heroSubtitle: 'জ্ঞান, চরিত্র ও মানবিক মূল্যবোধের সমন্বিত বিদ্যাপীঠ',
            aboutText: `${tenantInfo?.name || 'আমাদের প্রতিষ্ঠান'} শিক্ষাক্ষেত্রে একটি নির্ভরযোগ্য নাম।`,
            principalName: 'মুহাম্মদ নজরুল ইসলাম',
            principalDesignation: 'অধ্যক্ষ / সুপারিনটেনডেন্ট',
            principalMessage: 'সুশৃঙ্খল পরিবেশ ও আধুনিক পাঠ্যক্রম আমাদের প্রধান শক্তি।',
            primaryColor: '#1e3a8a',
            accentColor: '#0d9488',
          },
        });
      }
      return cfg;
    } catch (err) {
      logger.warn(`Prisma getConfig fallback: ${err.message}`);
      return SEED_CMS_CONFIGS.get(tenantId) || SEED_CMS_CONFIGS.get('ten-school-001');
    }
  }

  async updateConfig(tenantId, updateData) {
    if (process.env.DB_DISABLED === 'true') {
      const cfg = await this.getConfig(tenantId);
      Object.assign(cfg, updateData, { updatedAt: new Date() });
      SEED_CMS_CONFIGS.set(tenantId, cfg);
      return cfg;
    }

    try {
      return await prisma.cmsWebsiteConfig.upsert({
        where: { tenantId },
        update: updateData,
        create: { tenantId, ...updateData },
      });
    } catch (err) {
      const cfg = await this.getConfig(tenantId);
      Object.assign(cfg, updateData, { updatedAt: new Date() });
      SEED_CMS_CONFIGS.set(tenantId, cfg);
      return cfg;
    }
  }

  async listNotices(tenantId, filters = {}) {
    if (process.env.DB_DISABLED === 'true') {
      let list = SEED_NOTICES.filter((n) => n.tenantId === tenantId);
      if (filters.category) list = list.filter((n) => n.category === filters.category);
      // Pinned notices first, then newest
      return list.sort((a, b) => {
        if (a.isPinned !== b.isPinned) return b.isPinned ? 1 : -1;
        return new Date(b.publishedAt) - new Date(a.publishedAt);
      });
    }

    try {
      const where = { tenantId };
      if (filters.category) where.category = filters.category;
      return await prisma.cmsNotice.findMany({
        where,
        orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      });
    } catch (err) {
      return SEED_NOTICES.filter((n) => n.tenantId === tenantId);
    }
  }

  async findNoticeById(tenantId, id) {
    if (process.env.DB_DISABLED === 'true') {
      return SEED_NOTICES.find((n) => n.tenantId === tenantId && n.id === id) || null;
    }

    try {
      return await prisma.cmsNotice.findFirst({
        where: { tenantId, id },
      });
    } catch (err) {
      return SEED_NOTICES.find((n) => n.tenantId === tenantId && n.id === id) || null;
    }
  }

  async createNotice(tenantId, data) {
    const item = {
      id: data.id || `not-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      tenantId,
      title: data.title,
      content: data.content,
      category: data.category || 'GENERAL',
      attachmentUrl: data.attachmentUrl || null,
      isPinned: Boolean(data.isPinned),
      publishedAt: data.publishedAt ? new Date(data.publishedAt) : new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (process.env.DB_DISABLED === 'true') {
      SEED_NOTICES.unshift(item);
      return item;
    }

    try {
      return await prisma.cmsNotice.create({ data: item });
    } catch (err) {
      SEED_NOTICES.unshift(item);
      return item;
    }
  }

  async deleteNotice(tenantId, id) {
    const idx = SEED_NOTICES.findIndex((n) => n.tenantId === tenantId && n.id === id);
    if (idx !== -1) SEED_NOTICES.splice(idx, 1);
    if (process.env.DB_DISABLED !== 'true') {
      try {
        await prisma.cmsNotice.deleteMany({ where: { tenantId, id } });
      } catch (e) {}
    }
    return true;
  }

  async listGalleries(tenantId, category = null) {
    if (process.env.DB_DISABLED === 'true') {
      let list = SEED_GALLERIES.filter((g) => g.tenantId === tenantId);
      if (category) list = list.filter((g) => g.category === category);
      return list.sort((a, b) => a.displayOrder - b.displayOrder);
    }

    try {
      const where = { tenantId };
      if (category) where.category = category;
      return await prisma.cmsGallery.findMany({
        where,
        orderBy: { displayOrder: 'asc' },
      });
    } catch (err) {
      return SEED_GALLERIES.filter((g) => g.tenantId === tenantId);
    }
  }

  async createGallery(tenantId, data) {
    const item = {
      id: data.id || `gal-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      tenantId,
      title: data.title,
      category: data.category || 'Campus',
      imageUrl: data.imageUrl,
      caption: data.caption || null,
      displayOrder: parseInt(data.displayOrder || 1, 10),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    SEED_GALLERIES.push(item);
    if (process.env.DB_DISABLED !== 'true') {
      try {
        await prisma.cmsGallery.create({ data: item });
      } catch (e) {}
    }
    return item;
  }

  async deleteGallery(tenantId, id) {
    const idx = SEED_GALLERIES.findIndex((g) => g.tenantId === tenantId && g.id === id);
    if (idx !== -1) SEED_GALLERIES.splice(idx, 1);
    if (process.env.DB_DISABLED !== 'true') {
      try {
        await prisma.cmsGallery.deleteMany({ where: { tenantId, id } });
      } catch (e) {}
    }
    return true;
  }
}

export default new CmsRepository();
