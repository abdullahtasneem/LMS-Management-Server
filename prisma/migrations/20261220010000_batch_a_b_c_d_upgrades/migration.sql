-- AlterTable
ALTER TABLE "academic_sessions"
ADD COLUMN IF NOT EXISTS "name_hijri" TEXT;

-- AlterTable
ALTER TABLE "tenant_configs"
ADD COLUMN IF NOT EXISTS "sidebar_config_json" JSONB;

-- CreateTable
CREATE TABLE IF NOT EXISTS "custom_profile_fields" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL DEFAULT 'STUDENT',
    "field_key" TEXT NOT NULL,
    "label_en" TEXT NOT NULL,
    "label_bn" TEXT NOT NULL,
    "field_type" TEXT NOT NULL DEFAULT 'TEXT',
    "options_json" JSONB,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 1,
    "provisioned_column" TEXT,
    "storage_mode" TEXT NOT NULL DEFAULT 'JSON_FALLBACK',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_profile_fields_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "custom_profile_fields_tenant_id_entity_type_field_key_key"
ON "custom_profile_fields"("tenant_id", "entity_type", "field_key");
