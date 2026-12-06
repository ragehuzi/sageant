@echo off
REM Loads 50 Czone-style products into PostgreSQL.
REM Usage: run_seed.bat [database] [user] [host] [port]
REM Needs psql in PATH. If prompted, type your Postgres password.
set DB=%1
if "%DB%"=="" set DB=sageant
set PGUSER_=%2
if "%PGUSER_%"=="" set PGUSER_=postgres
set HOST=%3
if "%HOST%"=="" set HOST=localhost
set PORT=%4
if "%PORT%"=="" set PORT=5432

where psql >nul 2>nul
if errorlevel 1 (
  echo psql was not found. Add the PostgreSQL bin folder to PATH, or use run_seed_docker.bat.
  exit /b 1
)

psql -h %HOST% -p %PORT% -U %PGUSER_% -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='%DB%'" | findstr 1 >nul
if errorlevel 1 (
  echo Creating database %DB%
  psql -h %HOST% -p %PORT% -U %PGUSER_% -d postgres -c "CREATE DATABASE %DB%" || exit /b 1
)

psql -h %HOST% -p %PORT% -U %PGUSER_% -d %DB% -tAc "SELECT to_regclass('public.products')" | findstr products >nul
if errorlevel 1 (
  echo Tables not found, applying 01_schema_draft3.sql
  psql -h %HOST% -p %PORT% -U %PGUSER_% -d %DB% -v ON_ERROR_STOP=1 -f "%~dp001_schema_draft3.sql" || exit /b 1
)

psql -h %HOST% -p %PORT% -U %PGUSER_% -d %DB% -v ON_ERROR_STOP=1 -f "%~dp002_seed_products.sql" || exit /b 1
echo Done.
