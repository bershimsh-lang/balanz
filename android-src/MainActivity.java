package com.trainerlog.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.File;
import java.io.FileOutputStream;

/** מעטפת אנדרואיד: מציגה את האפליקציה ומספקת לה מצלמה, שיתוף קבצים, וואטסאפ ותזכורת יומית. */
public class MainActivity extends Activity {
  private WebView web;
  private ValueCallback<Uri[]> fileCallback;
  private Uri cameraUri;
  private static final int PICK_FILE = 7;

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(true);
    web.addJavascriptInterface(new Bridge(), "Android");
    web.setWebViewClient(new WebViewClient() {
      @Override
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        Uri u = request.getUrl();
        if ("file".equals(u.getScheme())) return false;
        openExternal(u);
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override
      public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        fileCallback = callback;
        Intent pick = params.createIntent();
        Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        cameraUri = null;
        try {
          ContentValues cv = new ContentValues();
          cv.put(MediaStore.Images.Media.DISPLAY_NAME, "doc_" + System.currentTimeMillis() + ".jpg");
          cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
          cameraUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
          camera.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
        } catch (Exception e) { cameraUri = null; }
        Intent chooser = Intent.createChooser(pick, "צילום או בחירת קובץ");
        if (cameraUri != null) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { camera });
        try {
          startActivityForResult(chooser, PICK_FILE);
        } catch (Exception e) {
          fileCallback = null;
          return false;
        }
        return true;
      }
    });
    setContentView(web);
    boolean fromReminder = getIntent() != null && getIntent().getBooleanExtra("add", false);
    web.loadUrl("file:///android_asset/index.html" + (fromReminder ? "#add" : ""));

    NotificationManager nm = getSystemService(NotificationManager.class);
    nm.createNotificationChannel(new NotificationChannel(Reminders.CHANNEL, "תזכורת יומית", NotificationManager.IMPORTANCE_HIGH));
    if (Build.VERSION.SDK_INT >= 33
        && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
      requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1);
    }
  }

  /** נפתח מהתראת התזכורת כשהאפליקציה כבר פתוחה */
  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    if (intent != null && intent.getBooleanExtra("add", false)) {
      web.evaluateJavascript("window.__app && window.__app.openAdd && window.__app.openAdd()", null);
    }
  }

  private void openExternal(Uri u) {
    try {
      Intent i = new Intent(Intent.ACTION_VIEW, u);
      i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      startActivity(i);
    } catch (Exception e) { /* אין אפליקציה מתאימה */ }
  }

  @Override
  protected void onActivityResult(int requestCode, int resultCode, Intent data) {
    super.onActivityResult(requestCode, resultCode, data);
    if (requestCode != PICK_FILE || fileCallback == null) return;
    Uri[] result = null;
    if (resultCode == RESULT_OK) {
      if (data != null && data.getData() != null) result = new Uri[] { data.getData() };
      else if (cameraUri != null) result = new Uri[] { cameraUri };
    }
    fileCallback.onReceiveValue(result);
    fileCallback = null;
  }

  @Override
  public void onBackPressed() {
    web.evaluateJavascript("window.appBack ? window.appBack() : false", value -> {
      if (!"true".equals(value)) finish();
    });
  }

  private class Bridge {
    @JavascriptInterface
    public void openUrl(String url) {
      runOnUiThread(() -> openExternal(Uri.parse(url)));
    }

    @JavascriptInterface
    public void copy(String text) {
      ClipboardManager cm = getSystemService(ClipboardManager.class);
      cm.setPrimaryClip(ClipData.newPlainText("text", text));
    }

    /** שיתוף קובץ (PDF/Excel) דרך חלון השיתוף של אנדרואיד */
    @JavascriptInterface
    public void shareFile(String name, String base64, String mime) {
      try {
        File dir = new File(getCacheDir(), "share");
        dir.mkdirs();
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
        File f = new File(dir, safe);
        try (FileOutputStream out = new FileOutputStream(f)) {
          out.write(Base64.decode(base64, Base64.DEFAULT));
        }
        Uri uri = Uri.parse("content://" + FilesProvider.AUTHORITY + "/" + Uri.encode(safe));
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType(mime);
        send.putExtra(Intent.EXTRA_STREAM, uri);
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent chooser = Intent.createChooser(send, "שיתוף");
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        runOnUiThread(() -> startActivity(chooser));
      } catch (Exception e) {
        runOnUiThread(() -> web.evaluateJavascript("window.__app && window.__app.toast && window.__app.toast('לא הצלחתי לשתף את הקובץ')", null));
      }
    }

    /** תזכורת יומית מדויקת. days: "0,1,2,3,4" (0 = ראשון) */
    @JavascriptInterface
    public void scheduleDaily(int hour, int minute, String days, String title, String body) {
      Reminders.save(MainActivity.this, true, hour, minute, days, title, body);
      Reminders.scheduleNext(MainActivity.this);
    }

    @JavascriptInterface
    public void cancelDaily() {
      Reminders.save(MainActivity.this, false, 17, 0, "", "", "");
      Reminders.cancel(MainActivity.this);
    }
  }
}
