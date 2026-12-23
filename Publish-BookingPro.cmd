@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"

echo.
echo === BookingPro ^| Publish to GitHub ===
echo Target: https://github.com/Lono011/BookingPro

where git >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Git is not installed. Install Git for Windows: https://git-scm.com/downloads/win
  pause
  exit /b 1
)
where gh >nul 2>nul
if errorlevel 1 (
  echo [ERROR] GitHub CLI is not installed.
  echo Install with: winget install --id GitHub.cli --source winget
  pause
  exit /b 1
)

gh auth status --hostname github.com >nul 2>nul
if errorlevel 1 (
  echo Sign in to GitHub in the browser window...
  gh auth login --hostname github.com --web --git-protocol https
  if errorlevel 1 goto :failed
)

set "GH_LOGIN="
for /f "usebackq delims=" %%A in (`gh api user -q .login 2^>nul`) do set "GH_LOGIN=%%A"
if /I not "%GH_LOGIN%"=="Lono011" (
  echo [ERROR] Signed in as "%GH_LOGIN%", expected Lono011.
  echo Switch account with: gh auth switch --hostname github.com --user Lono011
  pause
  exit /b 1
)

if not exist ".git" (
  git init -b main
  if errorlevel 1 goto :failed
)

git config --get user.name >nul 2>nul
if errorlevel 1 git config user.name "Lono011"
git config --get user.email >nul 2>nul
if errorlevel 1 git config user.email "147934439+Lono011@users.noreply.github.com"

git add --all
if errorlevel 1 goto :failed

git diff --cached --name-only | findstr /R /I /C:"^\.env$" /C:"^\.env\.local$" /C:"^\.env\.production$" /C:"\.sqlite$" /C:"\.db$" /C:"\.pem$" /C:"\.key$" >nul
if not errorlevel 1 (
  echo [ERROR] Private config or database detected in staged files. Aborting.
  pause
  exit /b 1
)

git diff --cached --quiet
if errorlevel 1 (
  git commit -m "feat: publish BookingPro portfolio release"
  if errorlevel 1 goto :failed
)

git remote get-url origin >nul 2>nul
if not errorlevel 1 (
  for /f "delims=" %%U in ('git remote get-url origin') do set "REMOTE=%%U"
  if /I not "!REMOTE!"=="https://github.com/Lono011/BookingPro.git" (
    echo [ERROR] Unexpected origin: !REMOTE!
    echo Refusing to push to the wrong repository.
    pause
    exit /b 1
  )
) else (
  gh repo view Lono011/BookingPro >nul 2>nul
  if errorlevel 1 (
    echo Creating public repository...
    gh repo create Lono011/BookingPro --public --description "Full-stack online booking platform with CRM and Telegram integration"
    if errorlevel 1 goto :failed
  )
  git remote add origin https://github.com/Lono011/BookingPro.git
  if errorlevel 1 goto :failed
)

echo Uploading project files...
git push --set-upstream origin main
if errorlevel 1 (
  echo.
  echo Push failed. No force push was attempted.
  echo If GitHub says the remote contains work, send the error here before retrying.
  goto :failed
)

echo.
echo Published: https://github.com/Lono011/BookingPro
echo Check GitHub Actions for build and test results.
pause
exit /b 0

:failed
echo.
echo [ERROR] Publishing did not complete.
pause
exit /b 1
