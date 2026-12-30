package app.peperino.gioco;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;

import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.android.installreferrer.api.ReferrerDetails;

/* Apre peperino.app/gioca/ con app=2 SUBITO (come l'app di prima).
   Al primo avvio legge in sottofondo da Google Play il quiz del link da cui è arrivata l'installazione:
   se c'è, riapre la pagina su quel quiz. */
public class LauncherActivity extends com.google.androidbrowserhelper.trusted.LauncherActivity {
    static final int APP_V = 3;   // 3 = rubrica a impronte (capodanno)

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        SharedPreferences p = getSharedPreferences("pep", MODE_PRIVATE);
        /* 22/12/2026: il segno si mette solo dopo una lettura riuscita (prima si perdeva se Google Play non rispondeva subito);
           allowBackup=false nel manifest evita che una reinstallazione ripristini il segno della vecchia installazione */
        if (!p.getBoolean("refDone", false)) readReferrer(getApplicationContext());
    }

    private static void readReferrer(final Context ctx) {
        try {
            final InstallReferrerClient c = InstallReferrerClient.newBuilder(ctx).build();
            c.startConnection(new InstallReferrerStateListener() {
                @Override public void onInstallReferrerSetupFinished(int code) {
                    String r = null;
                    try {
                        if (code == InstallReferrerClient.InstallReferrerResponse.OK) {
                            ReferrerDetails d = c.getInstallReferrer();
                            r = d.getInstallReferrer();
                            ctx.getSharedPreferences("pep", Context.MODE_PRIVATE).edit().putBoolean("refDone", true).apply();
                        } else if (code == InstallReferrerClient.InstallReferrerResponse.FEATURE_NOT_SUPPORTED) {
                            ctx.getSharedPreferences("pep", Context.MODE_PRIVATE).edit().putBoolean("refDone", true).apply();
                        }
                    } catch (Exception ignored) {}
                    try { c.endConnection(); } catch (Exception ignored) {}
                    if (r != null) open(ctx, r);
                }
                @Override public void onInstallReferrerServiceDisconnected() {}
            });
        } catch (Exception ignored) {}
    }

    private static void open(Context ctx, String r) {
        try {
            Uri q = Uri.parse("x://y/?" + r);
            String quiz = q.getQueryParameter("quiz"), code = q.getQueryParameter("ref");
            boolean okQuiz = quiz != null && quiz.matches("[A-Za-z0-9/_%.-]{4,160}");
            boolean okRef = code != null && code.matches("[A-Za-z0-9_-]{2,24}");
            if (!okQuiz && !okRef) return;
            Uri.Builder b = Uri.parse("https://peperino.app/gioca/").buildUpon().appendQueryParameter("app", String.valueOf(APP_V));
            if (okRef) b.appendQueryParameter("ref", code);
            if (okQuiz) b.appendQueryParameter("aquiz", quiz);
            Intent i = new Intent(Intent.ACTION_VIEW, b.build());
            i.setClass(ctx, LauncherActivity.class);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
        } catch (Exception ignored) {}
    }

    @Override
    protected Uri getLaunchingUrl() {
        Uri u = super.getLaunchingUrl();
        if (u.getQueryParameter("app") != null) return u;
        return u.buildUpon().appendQueryParameter("app", String.valueOf(APP_V)).build();
    }
}
