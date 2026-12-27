-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Profile" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "name" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "introduction" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "portrait" TEXT NOT NULL,
    "pageTitle" TEXT NOT NULL,
    "pageDescription" TEXT NOT NULL,
    "resume" TEXT NOT NULL,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);

