-- Job marketplace: quotes, saved jobs and alerts, reports, richer posts, expiry.
-- CreateEnum
CREATE TYPE "JobStart" AS ENUM ('ASAP', 'THIS_WEEK', 'THIS_MONTH', 'FLEXIBLE');

-- CreateEnum
CREATE TYPE "JobMaterials" AS ENUM ('CUSTOMER', 'PRO', 'DISCUSS');

-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('SENT', 'VIEWED', 'SHORTLISTED', 'DECLINED', 'ACCEPTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('SPAM', 'SCAM', 'WRONG_INFO', 'OFFENSIVE', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'DISMISSED', 'ACTIONED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "JobStatus" ADD VALUE 'HIRED';
ALTER TYPE "JobStatus" ADD VALUE 'REMOVED';

-- AlterEnum
ALTER TYPE "NotificationKind" ADD VALUE 'QUOTE';

-- AlterTable
ALTER TABLE "job_posts" ADD COLUMN     "expiresAt" TIMESTAMP(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP + interval '30 days'),
ADD COLUMN     "materials" "JobMaterials" NOT NULL DEFAULT 'DISCUSS',
ADD COLUMN     "photoKeys" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "repostOfId" TEXT,
ADD COLUMN     "siteVisit" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "start" "JobStart" NOT NULL DEFAULT 'FLEXIBLE',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Existing posts expire 30 days after they were posted; new ones get a date from the app.
UPDATE "job_posts" SET "expiresAt" = "createdAt" + interval '30 days';
ALTER TABLE "job_posts" ALTER COLUMN "expiresAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "job_quotes" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "proId" TEXT NOT NULL,
    "priceKobo" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "note" TEXT NOT NULL,
    "status" "QuoteStatus" NOT NULL DEFAULT 'SENT',
    "viewedAt" TIMESTAMP(3),
    "decidedAt" TIMESTAMP(3),
    "bookingId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "job_quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_jobs" (
    "userId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_jobs_pkey" PRIMARY KEY ("userId","jobId")
);

-- CreateTable
CREATE TABLE "job_alerts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "q" TEXT,
    "tradeId" INTEGER,
    "lgaId" INTEGER,
    "radiusKm" INTEGER NOT NULL DEFAULT 25,
    "minBudgetKobo" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_reports" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "note" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "job_quotes_bookingId_key" ON "job_quotes"("bookingId");

-- CreateIndex
CREATE INDEX "job_quotes_proId_createdAt_idx" ON "job_quotes"("proId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "job_quotes_jobId_proId_key" ON "job_quotes"("jobId", "proId");

-- CreateIndex
CREATE INDEX "saved_jobs_userId_createdAt_idx" ON "saved_jobs"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "job_alerts_userId_idx" ON "job_alerts"("userId");

-- CreateIndex
CREATE INDEX "job_reports_status_createdAt_idx" ON "job_reports"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "job_reports_jobId_reporterId_key" ON "job_reports"("jobId", "reporterId");

-- CreateIndex
CREATE INDEX "job_posts_status_expiresAt_idx" ON "job_posts"("status", "expiresAt");

-- AddForeignKey
ALTER TABLE "job_quotes" ADD CONSTRAINT "job_quotes_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "job_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_quotes" ADD CONSTRAINT "job_quotes_proId_fkey" FOREIGN KEY ("proId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_quotes" ADD CONSTRAINT "job_quotes_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_jobs" ADD CONSTRAINT "saved_jobs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_jobs" ADD CONSTRAINT "saved_jobs_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "job_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_alerts" ADD CONSTRAINT "job_alerts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_alerts" ADD CONSTRAINT "job_alerts_tradeId_fkey" FOREIGN KEY ("tradeId") REFERENCES "trades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_alerts" ADD CONSTRAINT "job_alerts_lgaId_fkey" FOREIGN KEY ("lgaId") REFERENCES "lgas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_reports" ADD CONSTRAINT "job_reports_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "job_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_reports" ADD CONSTRAINT "job_reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

