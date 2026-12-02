/*
  Warnings:

  - You are about to drop the column `updated_at` on the `projects` table. All the data in the column will be lost.
  - You are about to drop the column `created_by` on the `tasks` table. All the data in the column will be lost.
  - You are about to drop the column `is_active` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `updated_at` on the `users` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "tasks" DROP CONSTRAINT "tasks_created_by_fkey";

-- DropIndex
DROP INDEX "tasks_assigned_to_idx";

-- DropIndex
DROP INDEX "tasks_created_by_idx";

-- DropIndex
DROP INDEX "users_role_idx";

-- AlterTable
ALTER TABLE "projects" DROP COLUMN "updated_at";

-- AlterTable
ALTER TABLE "tasks" DROP COLUMN "created_by";

-- AlterTable
ALTER TABLE "users" DROP COLUMN "is_active",
DROP COLUMN "updated_at";
