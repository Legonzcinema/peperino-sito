#!/bin/bash
# Prova su emulatore: rubrica a spunte e ritorno nell'app. Le schermate finiscono nel ramo prove-android.
set -x
mkdir -p shots
A=adb
shot(){ $A exec-out screencap -p > shots/$1.png; $A exec-out uiautomator dump /dev/tty 2>/dev/null | head -c 20000 > shots/$1.xml; }
$A install -r android/app/build/outputs/apk/debug/app-debug.apk
add(){
  $A shell content insert --uri content://com.android.contacts/raw_contacts --bind account_type:n: --bind account_name:n:
  id=$($A shell content query --uri content://com.android.contacts/raw_contacts --projection _id | tail -1 | sed 's/.*_id=//' | tr -d '\r ')
  $A shell "content insert --uri content://com.android.contacts/data --bind raw_contact_id:i:$id --bind mimetype:s:vnd.android.cursor.item/name --bind data1:s:'$1'"
  $A shell "content insert --uri content://com.android.contacts/data --bind raw_contact_id:i:$id --bind mimetype:s:vnd.android.cursor.item/phone_v2 --bind data1:s:'$2' --bind data2:i:2"
}
add "Luca Rossi" "+39 333 1234567"
add "Marta Bianchi" "347 111 2222"
add "Zio Pino" "06 5551234"
add "Ännä Müller" "+49 151 2345678"
$A shell content query --uri content://com.android.contacts/data/phones --projection display_name:data1 > shots/contatti.txt
# Chrome senza le schermate di benvenuto (solo sull'emulatore)
$A root; sleep 2
$A shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line'
$A shell am set-debug-app --persistent com.android.chrome
sleep 3
tap(){ b=$(grep -o "\(text\|content-desc\)=\"[^\"]*$1[^\"]*\"[^>]*bounds=\"\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]\"" shots/$2.xml | head -1 | grep -o '\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]' | tr '[],' '   '); set -- $b; [ -n "$1" ] && $A shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 )) || echo "NON TROVATO $1"; }
# Percorso vero: app -> Lancia la sfida -> Scegli dalla rubrica (intent dalla pagina) -> spunte -> Fatto -> di nuovo nella pagina
$A shell pm grant app.peperino.gioco android.permission.READ_CONTACTS
$A logcat -c; $A shell monkey -p app.peperino.gioco -c android.intent.category.LAUNCHER 1; sleep 18; shot 01_avvio
$A logcat -d > shots/avvio_log_completo.txt; grep -iE "AndroidRuntime|FATAL|peperino|androidbrowserhelper|Exception" shots/avvio_log_completo.txt | head -150 > shots/avvio_log.txt
tap "18 anni" 01_avvio; sleep 4; shot 02_home
$A shell input swipe 160 550 160 150 400; sleep 2; shot 02b_home
tap "Lancia la sfida" 02b_home; sleep 4; shot 03_chi
tap "rubrica" 03_chi || true; grep -q "rubrica" shots/03_chi.xml || { $A shell input swipe 160 500 160 200 400; sleep 2; shot 03b_chi; tap "rubrica" 03b_chi; }; sleep 6; shot 04_rubrica
tap "Luca" 04_rubrica; sleep 1; tap "Marta" 04_rubrica; sleep 1; shot 05_spunte
tap "Fatto" 05_spunte; sleep 12; shot 06_ritorno
$A shell dumpsys activity activities | grep -E "topResumedActivity" > shots/attivita.txt
$A shell input swipe 160 500 160 150; sleep 2; shot 07_giu
# ---- GIRO 2: casi difficili ----
# a) cerca un nome
$A shell input swipe 160 200 160 500 300; sleep 1; shot 10_pagina
tap "rubrica" 10_pagina; sleep 5; shot 11_rubrica
tap "Cerca" 11_rubrica; sleep 1; $A shell input text "mar"; sleep 2; $A shell input keyevent KEYCODE_BACK; sleep 1; shot 12_cerca
# b) indietro dalla rubrica
$A shell input keyevent KEYCODE_BACK; sleep 4; shot 13_indietro
$A shell dumpsys activity activities | grep -E "topResumedActivity" > shots/13_attivita.txt
# c) Annulla
$A shell input swipe 160 200 160 500 300; sleep 1; shot 14_pagina
tap "rubrica" 14_pagina; sleep 5; shot 15_rubrica; tap "Annulla" 15_rubrica; sleep 10; shot 16_annulla
# d) permesso negato
$A shell pm revoke app.peperino.gioco android.permission.READ_CONTACTS; sleep 3
$A shell monkey -p app.peperino.gioco -c android.intent.category.LAUNCHER 1; sleep 12; shot 17_riaperta
$A shell input swipe 160 550 160 150 400; sleep 2; shot 17b; tap "Lancia la sfida" 17b; sleep 4; shot 18_chi
tap "rubrica" 18_chi; sleep 4; shot 19_permesso
tap "Don" 19_permesso; sleep 10; shot 20_negato
# e) molti contatti
$A shell pm grant app.peperino.gioco android.permission.READ_CONTACTS
for i in $(seq 1 60); do add "Amico Prova $i" "+39 333 00000$(printf %02d $i)" >/dev/null 2>&1; done
add "Zz Ultimo Della Lista Con Un Nome Lunghissimo Davvero" "3339990000"
$A shell am start -a android.intent.action.VIEW -d "peperino://rubrica?one=0"; sleep 6; shot 21_tanti
$A shell input swipe 160 550 160 100 300; $A shell input swipe 160 550 160 100 300; $A shell input swipe 160 550 160 100 300; $A shell input swipe 160 550 160 100 300; $A shell input swipe 160 550 160 100 300; sleep 2; shot 22_fondo
$A logcat -d | grep -E "FATAL|AndroidRuntime: " > shots/crash.txt
# una persona sola
$A shell am start -a android.intent.action.VIEW -d "peperino://rubrica?one=1"; sleep 5; shot 08_uno
$A logcat -d | grep -iE "peperino|androidbrowserhelper|AndroidRuntime|chromium" | tail -80 > shots/log.txt
exit 0
# Fri Dec 18 16:08:42 CET 2026
# r8 Fri Dec 18 16:09:21 CET 2026
# manage Fri Dec 18 16:20:33 CET 2026
