package com.trainerlog.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** מוסר לאפליקציות אחרות (וואטסאפ, מייל) קבצים ששותפו מתוך תיקיית השיתוף בלבד. */
public class FilesProvider extends ContentProvider {
  static final String AUTHORITY = "com.trainerlog.app.files";

  private File fileFor(Uri uri) throws FileNotFoundException {
    File dir = new File(getContext().getCacheDir(), "share");
    File f = new File(dir, uri.getLastPathSegment());
    try {
      if (!f.getCanonicalPath().startsWith(dir.getCanonicalPath() + File.separator) || !f.exists()) throw new FileNotFoundException();
    } catch (java.io.IOException e) { throw new FileNotFoundException(); }
    return f;
  }

  @Override public boolean onCreate() { return true; }

  @Override
  public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
    return ParcelFileDescriptor.open(fileFor(uri), ParcelFileDescriptor.MODE_READ_ONLY);
  }

  @Override
  public Cursor query(Uri uri, String[] projection, String selection, String[] args, String sort) {
    try {
      File f = fileFor(uri);
      MatrixCursor c = new MatrixCursor(new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE });
      c.addRow(new Object[] { f.getName(), f.length() });
      return c;
    } catch (FileNotFoundException e) { return null; }
  }

  @Override
  public String getType(Uri uri) {
    String n = uri.getLastPathSegment() == null ? "" : uri.getLastPathSegment().toLowerCase();
    if (n.endsWith(".pdf")) return "application/pdf";
    if (n.endsWith(".xlsx")) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
    if (n.endsWith(".png")) return "image/png";
    if (n.endsWith(".json")) return "application/json";
    return "application/octet-stream";
  }

  @Override public Uri insert(Uri uri, ContentValues v) { return null; }
  @Override public int delete(Uri uri, String s, String[] a) { return 0; }
  @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }
}
