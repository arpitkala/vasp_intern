-- ==========================================================
-- Makes the existing employees / face_embeddings tables
-- compatible with the ML team's database.py (SQLAlchemy),
-- WITHOUT removing or renaming any column the Node backend
-- already relies on. Safe to run multiple times.
-- ==========================================================

-- Their Employee model writes an `active` boolean on every insert/update.
-- Our dashboard keeps using `is_active` - both can coexist.
ALTER TABLE employees ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT TRUE;

-- Their FaceEmbedding model writes a `vector_json` text column and does
-- NOT supply `embedding` / `embedding_dimension` - those must become
-- optional so their INSERT (which omits them) doesn't fail.
ALTER TABLE face_embeddings ADD COLUMN IF NOT EXISTS vector_json TEXT;
ALTER TABLE face_embeddings ALTER COLUMN embedding DROP NOT NULL;
ALTER TABLE face_embeddings ALTER COLUMN embedding_dimension DROP NOT NULL;

-- Keep is_active/active in sync going forward so the admin dashboard's
-- "Active/Inactive" badge reflects registrations made via register_employee.py.
CREATE OR REPLACE FUNCTION sync_employee_active_flags() RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.active IS DISTINCT FROM OLD.active THEN
    NEW.is_active := NEW.active;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_employee_active ON employees;
CREATE TRIGGER trg_sync_employee_active
  BEFORE INSERT OR UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION sync_employee_active_flags();
