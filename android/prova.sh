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
# --- PROVA RUBRICA (capodanno): 2 contatti finti, permesso dato, lettura solo come impronte ---
$A shell am force-stop app.peperino.gioco; sleep 1
for c in "Luca Prova|333 000 0001" "Sara Prova|+39 333 000 0002" "Fisso Prova|06 0000 0003"; do
  n="${c%%|*}"; t="${c##*|}"
  id=$($A shell content insert --uri content://com.android.contacts/raw_contacts --bind account_type:n: --bind account_name:n: >/dev/null; $A shell content query --uri content://com.android.contacts/raw_contacts --projection _id | tail -1 | sed 's/.*_id=\([0-9]*\).*/\1/' | tr -d '\r')
  $A shell content insert --uri content://com.android.contacts/data --bind raw_contact_id:i:$id --bind mimetype:s:vnd.android.cursor.item/name --bind "data1:s:'$n'"
  $A shell content insert --uri content://com.android.contacts/data --bind raw_contact_id:i:$id --bind mimetype:s:vnd.android.cursor.item/phone_v2 --bind "data1:s:'$t'" --bind data2:i:2
done
$A shell content query --uri content://com.android.contacts/data/phones --projection display_name:data1 > shots/rubrica_contatti.txt
$A shell pm grant app.peperino.gioco android.permission.READ_CONTACTS
$A logcat -c
$A shell am start -W -a android.intent.action.VIEW -d "peperino://rubrica?scan=1" app.peperino.gioco
sleep 8; shot rubrica_8s
$A shell dumpsys activity activities > shots/rubrica_attivita.txt
$A logcat -d > shots/rubrica_log.txt
D=$(grep -o 'gioca/?app=[0-9]*#/amici/[A-Za-z0-9_-]*' shots/rubrica_attivita.txt shots/rubrica_log.txt | head -1 | sed 's/.*#\/amici\///')
echo "DATI=$D" > shots/rubrica_esito.txt
if [ -n "$D" ]; then
  P=$(printf '%s' "$D" | tr '_-' '/+'); while [ $(( ${#P} % 4 )) -ne 0 ]; do P="$P="; done
  printf '%s' "$P" | base64 -d > shots/rubrica_impronte.txt 2>&1; cat shots/rubrica_impronte.txt >> shots/rubrica_esito.txt; echo >> shots/rubrica_esito.txt
fi
for e in +393330000001 +393330000002 +390600000003; do echo "$e atteso: $(printf '%s' "peperino.app|rubrica|v1|$e" | sha256sum | cut -c1-20)" >> shots/rubrica_esito.txt; done
grep -c '3330000001\|3330000002\|333 000' shots/rubrica_impronte.txt > shots/rubrica_numeri_in_chiaro.txt || true
# --- PROVA RUBRICA «NO» (capodanno, 30/12): permesso tolto, la persona tocca «Non consentire» -> l'app torna a #/amici/no ---
$A shell am force-stop app.peperino.gioco; sleep 1
$A shell pm revoke app.peperino.gioco android.permission.READ_CONTACTS || true
$A shell pm clear-permission-flags app.peperino.gioco android.permission.READ_CONTACTS user-set user-fixed || true
$A logcat -c
$A shell am start -W -a android.intent.action.VIEW -d "peperino://rubrica?scan=1" app.peperino.gioco
sleep 4; shot rubrica_no_richiesta
$A shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; $A shell cat /sdcard/ui.xml > shots/rubrica_no_ui.xml
B=$(grep -o 'resource-id="com.android.permissioncontroller:id/permission_deny_button"[^>]*bounds="\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]"' shots/rubrica_no_ui.xml | grep -o 'bounds="[^"]*"' | head -1)
echo "PULSANTE=$B" > shots/rubrica_no_esito.txt
if [ -n "$B" ]; then
  set -- $(echo "$B" | grep -o '[0-9]*'); $A shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 ))
fi
sleep 6; shot rubrica_no_dopo
$A shell dumpsys activity activities > shots/rubrica_no_attivita.txt
$A logcat -d > shots/rubrica_no_log.txt
grep -o 'gioca/?app=[0-9]*#/amici/[A-Za-z0-9_-]*' shots/rubrica_no_attivita.txt shots/rubrica_no_log.txt | head -3 >> shots/rubrica_no_esito.txt
$A shell dumpsys package app.peperino.gioco | grep -i "READ_CONTACTS" >> shots/rubrica_no_esito.txt
exit 0
# Fri Dec 18 23:13:59 CET 2026
# Fri Dec 18 23:20:33 CET 2026
