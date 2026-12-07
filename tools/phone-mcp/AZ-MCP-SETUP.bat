@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==== AZ PHONE - تجهيز التحكم المباشر بالجوال ====
echo.
set /p SER=<az-phone-address.txt
adb start-server >nul 2>&1
adb connect %SER% >nul 2>&1
adb -s %SER% get-state 2>nul | findstr /c:"device" >nul
if errorlevel 1 (
  echo [خطأ] الجوال غير متصل. شغّل AZ-PHONE.bat أولاً ثم أعد تشغيل هذا الملف.
  pause
  exit /b 1
)
echo [1/3] الجوال متصل: %SER%
if not exist ADBKeyboard.apk (
  powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol='Tls12'; $ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/senzhk/ADBKeyBoard/raw/master/ADBKeyboard.apk' -OutFile 'ADBKeyboard.apk'"
)
if not exist ADBKeyboard.apk (
  echo [تنبيه] تعذّر تنزيل لوحة مفاتيح ADB. الكتابة بالعربي لن تعمل حتى تُثبَّت، والباقي يعمل.
) else (
  adb -s %SER% install -r ADBKeyboard.apk
  adb -s %SER% shell ime enable com.android.adbkeyboard/.AdbIME
  echo [2/3] لوحة مفاتيح ADB جاهزة للكتابة بالعربي
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0az-mcp-register.ps1"
if errorlevel 1 (
  echo [خطأ] لم أجد ملف إعدادات تطبيق Claude.
  pause
  exit /b 1
)
echo [3/3] أُضيف خادم az-phone إلى تطبيق Claude
echo.
echo الخطوة الأخيرة: أغلق تطبيق Claude تماماً (زر الفأرة الأيمن على أيقونته بجانب الساعة ثم Quit) وافتحه من جديد.
echo.
pause
