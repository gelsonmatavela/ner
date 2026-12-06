-- CreateEnum
CREATE TYPE "TherapistStatus" AS ENUM ('PENDING', 'ACTIVE', 'PAUSED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "AppointmentKind" AS ENUM ('SCHEDULED', 'URGENT');

-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('REQUESTED', 'ACCEPTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW', 'EXPIRED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'THERAPIST';

-- CreateTable
CREATE TABLE "therapist_profiles" (
    "id" TEXT NOT NULL,
    "churchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "TherapistStatus" NOT NULL DEFAULT 'PENDING',
    "displayName" TEXT NOT NULL,
    "headline" TEXT,
    "bio" TEXT,
    "photoUrl" TEXT,
    "licenseRef" TEXT,
    "specialties" TEXT[],
    "languages" TEXT[],
    "acceptsUrgent" BOOLEAN NOT NULL DEFAULT false,
    "onDuty" BOOLEAN NOT NULL DEFAULT false,
    "sessionMinutes" INTEGER NOT NULL DEFAULT 50,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "therapist_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapist_availability" (
    "id" TEXT NOT NULL,
    "therapistId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "therapist_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointments" (
    "id" TEXT NOT NULL,
    "churchId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "therapistId" TEXT,
    "kind" "AppointmentKind" NOT NULL DEFAULT 'SCHEDULED',
    "status" "AppointmentStatus" NOT NULL DEFAULT 'REQUESTED',
    "reference" TEXT NOT NULL,
    "reason" TEXT,
    "clinicalNotes" TEXT,
    "scheduledFor" TIMESTAMP(3),
    "durationMinutes" INTEGER NOT NULL DEFAULT 50,
    "videoRoom" TEXT,
    "acceptedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelledBy" TEXT,
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "therapist_profiles_churchId_status_idx" ON "therapist_profiles"("churchId", "status");

-- CreateIndex
CREATE INDEX "therapist_profiles_churchId_onDuty_acceptsUrgent_idx" ON "therapist_profiles"("churchId", "onDuty", "acceptsUrgent");

-- CreateIndex
CREATE INDEX "therapist_profiles_deletedAt_idx" ON "therapist_profiles"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "therapist_profiles_churchId_userId_key" ON "therapist_profiles"("churchId", "userId");

-- CreateIndex
CREATE INDEX "therapist_availability_therapistId_weekday_idx" ON "therapist_availability"("therapistId", "weekday");

-- CreateIndex
CREATE UNIQUE INDEX "therapist_availability_therapistId_weekday_startMinute_key" ON "therapist_availability"("therapistId", "weekday", "startMinute");

-- CreateIndex
CREATE INDEX "appointments_churchId_kind_status_idx" ON "appointments"("churchId", "kind", "status");

-- CreateIndex
CREATE INDEX "appointments_churchId_therapistId_status_idx" ON "appointments"("churchId", "therapistId", "status");

-- CreateIndex
CREATE INDEX "appointments_churchId_patientId_idx" ON "appointments"("churchId", "patientId");

-- CreateIndex
CREATE INDEX "appointments_scheduledFor_idx" ON "appointments"("scheduledFor");

-- CreateIndex
CREATE UNIQUE INDEX "appointments_churchId_reference_key" ON "appointments"("churchId", "reference");

-- AddForeignKey
ALTER TABLE "therapist_profiles" ADD CONSTRAINT "therapist_profiles_churchId_fkey" FOREIGN KEY ("churchId") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_profiles" ADD CONSTRAINT "therapist_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_availability" ADD CONSTRAINT "therapist_availability_therapistId_fkey" FOREIGN KEY ("therapistId") REFERENCES "therapist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_churchId_fkey" FOREIGN KEY ("churchId") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_therapistId_fkey" FOREIGN KEY ("therapistId") REFERENCES "therapist_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
