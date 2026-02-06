-- Arreglar políticas RLS para user_profiles
-- Eliminar políticas existentes que pueden estar causando conflictos
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;
DROP POLICY IF EXISTS "Enable read access for own profile" ON user_profiles;
DROP POLICY IF EXISTS "Enable insert for own profile" ON user_profiles;
DROP POLICY IF EXISTS "Enable update for own profile" ON user_profiles;

-- Asegurar que la tabla tenga las columnas necesarias
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS phone TEXT,
ADD COLUMN IF NOT EXISTS position TEXT,
ADD COLUMN IF NOT EXISTS department TEXT;

-- Crear políticas RLS más simples y permisivas
CREATE POLICY "Allow all operations for authenticated users" ON user_profiles
FOR ALL USING (auth.uid() = id);

-- Asegurar que RLS esté habilitado
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Verificar que la tabla tenga la estructura correcta
DO $$
BEGIN
    -- Verificar que existe la columna id como UUID
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'user_profiles' 
        AND column_name = 'id' 
        AND data_type = 'uuid'
    ) THEN
        ALTER TABLE user_profiles ALTER COLUMN id TYPE UUID USING id::UUID;
    END IF;
END $$;
