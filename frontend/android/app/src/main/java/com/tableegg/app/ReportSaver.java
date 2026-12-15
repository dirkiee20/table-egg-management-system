package com.tableegg.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "ReportSaver")
public class ReportSaver extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("text/csv")
            .putExtra(Intent.EXTRA_TITLE, call.getString("filename"));
        try {
            startActivityForResult(call, intent, "writeReport");
        } catch (ActivityNotFoundException e) {
            call.reject("File picker unavailable", e);
        }
    }

    @ActivityCallback
    private void writeReport(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            call.resolve();
            return;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        String csv = call.getString("csv");
        if (uri == null || !"content".equals(uri.getScheme()) || csv == null) {
            call.reject("Missing report or destination");
            return;
        }
        getBridge().execute(() -> {
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException("Cannot open destination");
                out.write(csv.getBytes(StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException e) {
                call.reject("Cannot save report", e);
                return;
            }
            call.resolve();
        });
    }
}
