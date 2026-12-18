#!/bin/bash
# Prova della versione FIRMATA (come quella su Google Play): Chrome la riconosce come app verificata, con la schermata iniziale.
set -x
mkdir -p shots
A=adb
shot(){ $A exec-out screencap -p > shots/$1.png; }
$A install -r android/app/build/outputs/apk/release/app-release.apk || ls -la android/app/build/outputs/apk/*/
$A root; sleep 2
$A shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line'
$A shell am set-debug-app --persistent com.android.chrome
$A shell am force-stop com.android.chrome
sleep 2
$A logcat -c
$A shell monkey -p app.peperino.gioco -c android.intent.category.LAUNCHER 1
for t in 2 5 10 20 35; do sleep $((t==2?2:t-prev)); prev=$t; shot avvio_${t}s; done
$A shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" > shots/attivita.txt
$A logcat -d > shots/log_completo.txt
grep -iE "peperino|androidbrowserhelper|TwaLauncher|Splash|FATAL|AndroidRuntime|DigitalAssetLinks|OriginVerifier|cr_" shots/log_completo.txt | grep -v "Monkey" | head -300 > shots/log.txt
# seconda apertura (referrer già letto)
$A shell am force-stop app.peperino.gioco; sleep 2
$A shell monkey -p app.peperino.gioco -c android.intent.category.LAUNCHER 1; sleep 15; shot seconda_15s
exit 0
# Fri Dec 18 23:13:59 CET 2026
# Fri Dec 18 23:20:33 CET 2026
