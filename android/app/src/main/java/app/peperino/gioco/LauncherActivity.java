package app.peperino.gioco;

import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.android.installreferrer.api.ReferrerDetails;

/* Apre peperino.app/gioca/ con app=2 (la pagina sa che c'è la rubrica a spunte).
   Al primo avvio legge da Google Play il quiz e il codice ambasciatore del link da cui è arrivata l'installazione. */
public class LauncherActivity extends com.google.androidbrowserhelper.trusted.LauncherActivity {
    static final int APP_V = 2;
    private boolean waiting;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SharedPreferences p = getSharedPreferences("pep", MODE_PRIVATE);
        waiting = !p.getBoolean("refDone", false);
        super.onCreate(savedInstanceState);
        if (waiting) readReferrer(p);
    }

    @Override
    protected boolean shouldLaunchImmediately() { return !waiting; }

    private void readReferrer(SharedPreferences p) {
        final Handler h = new Handler(Looper.getMainLooper());
        final boolean[] done = {false};
        final Runnable go = () -> { if (done[0]) return; done[0] = true; p.edit().putBoolean("refDone", true).apply(); waiting = false; launchTwa(); };
        h.postDelayed(go, 2500);
        try {
            final InstallReferrerClient c = InstallReferrerClient.newBuilder(this).build();
            c.startConnection(new InstallReferrerStateListener() {
                @Override public void onInstallReferrerSetupFinished(int code) {
                    try {
                        if (code == InstallReferrerClient.InstallReferrerResponse.OK) {
                            ReferrerDetails d = c.getInstallReferrer();
                            String r = d.getInstallReferrer();
                            if (r != null) p.edit().putString("ref", r).apply();
                        }
                    } catch (Exception ignored) {}
                    try { c.endConnection(); } catch (Exception ignored) {}
                    h.post(go);
                }
                @Override public void onInstallReferrerServiceDisconnected() { h.post(go); }
            });
        } catch (Exception e) { h.post(go); }
    }

    @Override
    protected Uri getLaunchingUrl() {
        Uri u = super.getLaunchingUrl();
        Uri.Builder b = u.buildUpon();
        if (u.getQueryParameter("app") == null) b.appendQueryParameter("app", String.valueOf(APP_V));
        SharedPreferences p = getSharedPreferences("pep", MODE_PRIVATE);
        String r = p.getString("ref", null);
        if (r != null) {
            p.edit().remove("ref").apply();
            Uri q = Uri.parse("x://y/?" + r);
            String quiz = q.getQueryParameter("quiz"), code = q.getQueryParameter("ref");
            if (code != null && code.matches("[A-Za-z0-9_-]{2,24}")) b.appendQueryParameter("ref", code);
            if (quiz != null && quiz.length() < 160 && u.getFragment() == null) b.appendQueryParameter("aquiz", quiz);
        }
        return b.build();
    }
}
