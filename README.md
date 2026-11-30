# 🎓 RizeX Multi-Tenant EMS — Express Backend

Production-Grade Multi-Tenant SaaS Education Management Backend for Bangladeshi Educational Institutions (Schools, Colleges, Alia Madrasas, Qawmi Madrasas, Universities).

Built with **Node.js**, **Express.js**, **Prisma ORM**, **PostgreSQL / MySQL / SQLite**, **JWT & Passport Auth**, and **Automated Cron Jobs**.

---

## 🚀 Quick Start (Local Development)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
# Copy .env.example to .env and adjust variables as needed
cp .env.example .env

# 3. Generate Prisma client
npm run prisma:generate

# 4. Run database seed (Optional)
npm run seed

# 5. Start development server (Port 5000)
npm run dev
```

The backend will start at: `http://localhost:5000`
- Health Check API: `http://localhost:5000/api/v1/health`
- Tenants List API: `http://localhost:5000/api/v1/tenants`

---

## 🌐 Cloud Deployment (Render.com / Railway / Heroku / VPS)

### Option 1: Render.com / Railway.app
1. Create a new **Web Service** and link your GitHub repository (`LMS-Backend`).
2. **Build Command**: `npm install && npm run build`
3. **Start Command**: `npm start`
4. **Environment Variables**:
   ```env
   NODE_ENV=production
   DATABASE_URL=postgresql://user:password@host:5432/dbname?schema=public
   SESSION_SECRET=your-secure-32-char-random-secret
   JWT_SECRET=your-production-jwt-token-secret
   CORS_ORIGIN=https://your-frontend-app.vercel.app,https://yourdomain.com
   ```

### Option 2: Linux VPS (Ubuntu + PM2 + Nginx)
```bash
git clone <your-backend-repo-url>
cd LMS-Backend
npm install
npm run build
pm2 start server.js --name "ems-backend"
```

---

## 📦 Push to Your Own GitHub Repository

```bash
git init
git add .
git commit -m "feat: initial commit for standalone LMS Express Backend"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-backend-repo>.git
git push -u origin main
```

---

## 🧪 Run Integration Tests

```bash
npm test
```
*(Runs complete 81/81 automated verification tests)*
