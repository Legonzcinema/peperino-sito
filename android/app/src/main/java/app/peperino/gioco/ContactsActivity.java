package app.peperino.gioco;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.ContactsContract;
import android.text.Editable;
import android.text.TextWatcher;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import org.json.JSONArray;

import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/* Rubrica a spunte. I numeri non escono dal telefono: tornano alla pagina solo per aprire WhatsApp sulla chat giusta. */
public class ContactsActivity extends Activity {
    private static final int REQ = 7;
    private static final int BG = Color.parseColor("#0A0A0C"), CARD = Color.parseColor("#1A1A1F"), MUT = Color.parseColor("#A1A1AA"), PINK = Color.parseColor("#FF2D7A");
    private boolean one;
    private final List<String[]> all = new ArrayList<>();
    private final List<Integer> shown = new ArrayList<>();
    private final Set<Integer> picked = new HashSet<>();
    private Button done;
    private BaseAdapter adapter;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Uri d = getIntent().getData();
        one = d != null && "1".equals(d.getQueryParameter("one"));
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.READ_CONTACTS}, REQ);
        } else build();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code != REQ) return;
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) build(); else back("no");
    }

    private int dp(int v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }

    private static String key(String s) { return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ITALY); }

    private void load() {
        Map<String, String[]> m = new LinkedHashMap<>();
        String[] cols = {ContactsContract.CommonDataKinds.Phone.CONTACT_ID, ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER};
        try (Cursor c = getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI, cols, null, null, ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " COLLATE LOCALIZED ASC")) {
            if (c == null) return;
            while (c.moveToNext()) {
                String id = c.getString(0), name = c.getString(1), num = c.getString(2);
                if (name == null || num == null || name.trim().isEmpty()) continue;
                String n = num.replaceAll("[^0-9+]", "");
                String[] cur = m.get(id);
                boolean mob = n.startsWith("+393") || n.startsWith("3") || n.startsWith("00393");
                if (cur == null) m.put(id, new String[]{name.trim(), n, mob ? "1" : "0"});
                else if (!"1".equals(cur[2]) && mob) { cur[1] = n; cur[2] = "1"; }
            }
        } catch (Exception ignored) {}
        all.addAll(m.values());
    }

    private void build() {
        load();
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BG);
        root.setPadding(dp(18), dp(22), dp(18), dp(14));

        TextView t = new TextView(this);
        t.setText(one ? "Chi vuoi sfidare?" : "Chi vuoi sfidare? Spunta i tuoi amici");
        t.setTextColor(Color.WHITE); t.setTextSize(22); t.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(t);
        TextView s = new TextView(this);
        s.setText("I numeri restano sul tuo telefono: servono solo ad aprire WhatsApp sulla chat giusta.");
        s.setTextColor(MUT); s.setTextSize(14); s.setPadding(0, dp(6), 0, dp(12));
        root.addView(s);

        EditText q = new EditText(this);
        q.setHint("Cerca un nome"); q.setHintTextColor(MUT); q.setTextColor(Color.WHITE); q.setSingleLine(true);
        GradientDrawable fb = new GradientDrawable(); fb.setColor(CARD); fb.setCornerRadius(dp(16));
        q.setBackground(fb); q.setPadding(dp(16), dp(12), dp(16), dp(12));
        root.addView(q, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        ListView lv = new ListView(this);
        lv.setDivider(null); lv.setPadding(0, dp(8), 0, dp(8)); lv.setClipToPadding(false);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
        root.addView(lv, lp);

        if (all.isEmpty()) {
            TextView e = new TextView(this);
            e.setText("Nella rubrica non ci sono contatti con un numero di telefono.");
            e.setTextColor(MUT); e.setTextSize(15); e.setGravity(Gravity.CENTER); e.setPadding(0, dp(30), 0, dp(30));
            root.addView(e, 3);
        }

        done = new Button(this);
        done.setAllCaps(false); done.setTextColor(Color.WHITE); done.setTextSize(17); done.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable bb = new GradientDrawable(); bb.setColor(PINK); bb.setCornerRadius(dp(30));
        done.setBackground(bb);
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(56));
        root.addView(done, blp);
        Button cancel = new Button(this);
        cancel.setAllCaps(false); cancel.setText("Annulla"); cancel.setTextColor(MUT); cancel.setBackgroundColor(Color.TRANSPARENT);
        root.addView(cancel, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)));
        cancel.setOnClickListener(v -> back(""));
        done.setOnClickListener(v -> send());

        filter("");
        adapter = new BaseAdapter() {
            public int getCount() { return shown.size(); }
            public Object getItem(int i) { return all.get(shown.get(i)); }
            public long getItemId(int i) { return shown.get(i); }
            public View getView(int i, View v, ViewGroup parent) {
                TextView row = v instanceof TextView ? (TextView) v : new TextView(ContactsActivity.this);
                int k = shown.get(i); boolean on = picked.contains(k);
                row.setText((on ? "✅  " : "⚪  ") + all.get(k)[0]);
                row.setTextColor(Color.WHITE); row.setTextSize(17);
                row.setPadding(dp(14), dp(14), dp(14), dp(14));
                GradientDrawable g = new GradientDrawable(); g.setColor(on ? Color.parseColor("#3A1029") : CARD); g.setCornerRadius(dp(14));
                if (on) g.setStroke(dp(1), PINK);
                row.setBackground(g);
                return row;
            }
        };
        lv.setDividerHeight(dp(6)); lv.setDivider(new GradientDrawable());
        lv.setAdapter(adapter);
        lv.setOnItemClickListener((p, v, i, id) -> {
            int k = shown.get(i);
            if (picked.contains(k)) picked.remove(k);
            else { if (one) picked.clear(); picked.add(k); }
            refresh();
        });
        q.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence a, int b1, int c, int d) {}
            public void onTextChanged(CharSequence a, int b1, int c, int d) {}
            public void afterTextChanged(Editable e) { filter(e.toString()); refresh(); }
        });
        refresh();
        root.setFocusableInTouchMode(true); root.requestFocus();
        setContentView(root);
    }

    private void filter(String f) {
        shown.clear(); String k = key(f.trim());
        for (int i = 0; i < all.size(); i++) if (k.isEmpty() || key(all.get(i)[0]).contains(k)) shown.add(i);
    }

    private void refresh() {
        if (adapter != null) adapter.notifyDataSetChanged();
        int n = picked.size();
        done.setEnabled(n > 0); done.setAlpha(n > 0 ? 1f : 0.5f);
        done.setText(n == 0 ? (one ? "Scegli una persona" : "Spunta chi vuoi sfidare") : one ? "Fatto" : "Fatto · " + n + (n == 1 ? " amico" : " amici"));
    }

    private void send() {
        JSONArray a = new JSONArray();
        for (int k : picked) { JSONArray x = new JSONArray(); x.put(all.get(k)[0]); x.put(all.get(k)[1]); a.put(x); if (a.length() >= 50) break; }
        back(Base64.encodeToString(a.toString().getBytes(StandardCharsets.UTF_8), Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING));
    }

    /* torna all'app sulla stessa pagina: #/rubrica/<dati> (vuoto = annullato, no = permesso negato) */
    private void back(String data) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://peperino.app/gioca/?app=" + LauncherActivity.APP_V + "#/rubrica/" + data));
        i.setClass(this, LauncherActivity.class);
        startActivity(i);
        finish();
    }
}
